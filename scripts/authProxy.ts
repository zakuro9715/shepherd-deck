import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import type { Duplex } from 'node:stream'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { createServer, request } from 'node:http'

export const LOGIN_PATH = '/__login'
/** The prefix makes browsers refuse the cookie from other subdomains and over plain HTTP. */
const COOKIE = '__Host-shepherd-tunnel'
const SESSION_SECONDS = 7 * 24 * 60 * 60
const MAX_FAILURES = 10
const FAILURE_WINDOW = 60_000
const MAX_FORM_LENGTH = 4096

const TEXTS = {
  ja: { title: 'ログイン', password: 'パスワード', submit: 'ログイン', wrong: 'パスワードが違います', locked: '失敗が続いたため、ログインを制限しています。1 分ほど待ってください' },
  en: { title: 'Log in', password: 'Password', submit: 'Log in', wrong: 'Wrong password', locked: 'Too many failed attempts. Wait about a minute' },
}

function loginPage (acceptLanguage: string | undefined, failure?: 'wrong' | 'locked'): string {
  const language = acceptLanguage?.toLowerCase().startsWith('ja') ? 'ja' : 'en'
  const text = TEXTS[language]
  return `<!DOCTYPE html>
<html lang="${language}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${text.title}</title>
<style>
  :root { color-scheme: light dark; font-family: sans-serif }
  form { display: grid; gap: 1rem; max-width: 20rem; margin: 20vh auto 0; padding: 0 1rem }
  label { display: grid; gap: .25rem }
  input, button { font: inherit; padding: .5rem }
  p { margin: 0 }
</style>
<form method="post" action="${LOGIN_PATH}">
  <label>${text.password}<input type="password" name="password" autocomplete="current-password" required autofocus></label>
  ${failure ? `<p role="alert">${text[failure]}</p>` : ''}
  <button>${text.submit}</button>
</form>
</html>
`
}

/** Returns null if the form is too long. */
async function readForm (req: IncomingMessage): Promise<URLSearchParams | null> {
  const chunks: Buffer[] = []
  let length = 0
  for await (const chunk of req) {
    length += chunk.length
    if (length > MAX_FORM_LENGTH) {return null}
    chunks.push(chunk)
  }
  return new URLSearchParams(Buffer.concat(chunks).toString())
}

const digest = (text: string) => createHash('sha256').update(text).digest()

/** Whether a page of the same host sent the request. The scheme is left out because the tunnel ends TLS. */
function isSameOrigin ({ headers }: IncomingMessage): boolean {
  return headers.host !== undefined && (headers.origin === `https://${headers.host}` || headers.origin === `http://${headers.host}`)
}

/**
 * Server that asks for the password and passes everything else on to the dashboard at the port of this machine.
 * It makes requests look local, so it has to check by itself that other sites did not send them.
 */
export function createAuthProxy (password: string, port: number): Server {
  const expected = digest(password)
  /** Expiration times by token */
  const sessions = new Map<string, number>()
  let failures: number[] = []

  function isLoggedIn ({ headers }: IncomingMessage): boolean {
    const cookie = headers.cookie?.split(';').map(part => part.trim()).find(part => part.startsWith(`${COOKIE}=`))
    const expiration = cookie && sessions.get(cookie.slice(COOKIE.length + 1))
    return Boolean(expiration && expiration > Date.now())
  }

  function startSession (): string {
    const now = Date.now()
    for (const [token, expiration] of sessions) {
      if (expiration <= now) {sessions.delete(token)}
    }
    const token = randomBytes(32).toString('base64url')
    sessions.set(token, now + SESSION_SECONDS * 1000)
    return token
  }

  function sendLogin (req: IncomingMessage, res: ServerResponse, status: number, failure?: 'wrong' | 'locked') {
    res.writeHead(status, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': `default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`,
    })
    res.end(loginPage(req.headers['accept-language'], failure))
  }

  async function logIn (req: IncomingMessage, res: ServerResponse) {
    const form = await readForm(req)
    if (!form) {
      res.writeHead(413, { Connection: 'close' }).end()
      return
    }
    // The address of the client is only known from headers that it can forge, so the limit is for everyone.
    failures = failures.filter(time => time > Date.now() - FAILURE_WINDOW)
    if (failures.length >= MAX_FAILURES) {
      sendLogin(req, res, 429, 'locked')
      return
    }
    if (!timingSafeEqual(digest(form.get('password') ?? ''), expected)) {
      failures.push(Date.now())
      sendLogin(req, res, 401, 'wrong')
      return
    }
    res.writeHead(303, {
      'Location': '/',
      'Cache-Control': 'no-store',
      'Set-Cookie': `${COOKIE}=${startSession()}; Path=/; Max-Age=${SESSION_SECONDS}; HttpOnly; Secure; SameSite=Lax`,
    }).end()
  }

  function forward (req: IncomingMessage) {
    const headers = { ...req.headers, host: `localhost:${port}` }
    if (headers.origin) {headers.origin = `http://localhost:${port}`}
    return request({ host: '127.0.0.1', port, method: req.method, path: req.url, headers })
  }

  const server = createServer((req, res) => {
    const isRead = req.method === 'GET' || req.method === 'HEAD'
    if (!isRead && !isSameOrigin(req)) {
      res.writeHead(403).end()
      return
    }
    if (req.method === 'POST' && req.url === LOGIN_PATH) {
      logIn(req, res).catch(() => res.destroy())
      return
    }
    if (!isLoggedIn(req)) {
      sendLogin(req, res, 401)
      return
    }
    const upstream = forward(req)
    upstream.on('response', response => {
      res.writeHead(response.statusCode ?? 502, response.headers)
      response.on('error', () => res.destroy())
      response.pipe(res)
    })
    upstream.on('error', () => {
      if (res.headersSent) {res.destroy()} else {res.writeHead(502).end('The dashboard is not running')}
    })
    res.on('close', () => upstream.destroy())
    req.pipe(upstream)
  })

  server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    socket.on('error', () => socket.destroy())
    const refuse = (status: string) => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`)
    if (!isSameOrigin(req)) {
      refuse('403 Forbidden')
      return
    }
    if (!isLoggedIn(req)) {
      refuse('401 Unauthorized')
      return
    }
    const upstream = forward(req)
    upstream.on('upgrade', (response, upstreamSocket, upstreamHead) => {
      const lines = [`HTTP/1.1 ${response.statusCode} ${response.statusMessage}`]
      for (let i = 0; i < response.rawHeaders.length; i += 2) {lines.push(`${response.rawHeaders[i]}: ${response.rawHeaders[i + 1]}`)}
      socket.write(`${lines.join('\r\n')}\r\n\r\n`)
      socket.write(upstreamHead)
      upstreamSocket.write(head)
      upstreamSocket.on('error', () => socket.destroy())
      upstreamSocket.on('close', () => socket.destroy())
      socket.on('close', () => upstreamSocket.destroy())
      upstreamSocket.pipe(socket).pipe(upstreamSocket)
    })
    upstream.on('response', response => {
      response.resume()
      refuse(`${response.statusCode} ${response.statusMessage}`)
    })
    upstream.on('error', () => refuse('502 Bad Gateway'))
    upstream.end()
  })

  return server
}
