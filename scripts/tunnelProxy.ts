import type { IncomingMessage, Server } from 'node:http'
import type { Duplex } from 'node:stream'
import { createServer, request } from 'node:http'
import { createGzip } from 'node:zlib'

const COMPRESSIBLE = /^(?:text\/(?!event-stream)|application\/(?:[\w.+-]*json|javascript|wasm)|image\/svg)/

/** The dashboard itself does not compress, which is fine on this machine but slow on mobile networks. */
function canCompress (req: IncomingMessage, { headers, statusCode }: IncomingMessage) {
  return req.method === 'GET' && statusCode === 200 && !headers['content-encoding']
    && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''))
    && COMPRESSIBLE.test(headers['content-type'] ?? '')
    && !(Number(headers['content-length']) < 1000)
}

/**
 * Server that passes requests from Tailscale on to the dashboard at the port of this machine. It makes them look local,
 * so it has to check by itself that they come from a device of the user, and that other sites did not send them.
 */
export function createTunnelProxy ({ host, login, port }: {
  /** Name that devices reach this one by */
  host: string
  /** Account whose devices have access */
  login: string
  port: number
}): Server {
  /** Tailscale sets the header itself, and leaves it out for devices without a user and for the public internet. */
  const isAllowed = ({ headers }: IncomingMessage) => headers.host === host && headers['tailscale-user-login'] === login

  const isSameOrigin = ({ headers }: IncomingMessage) => headers.origin === `https://${host}`

  function forward (req: IncomingMessage) {
    const headers = { ...req.headers, host: `localhost:${port}` }
    if (headers.origin) {headers.origin = `http://localhost:${port}`}
    return request({ host: '127.0.0.1', port, method: req.method, path: req.url, headers })
  }

  const server = createServer((req, res) => {
    const isRead = req.method === 'GET' || req.method === 'HEAD'
    if (!isAllowed(req) || (!isRead && !isSameOrigin(req))) {
      res.writeHead(403).end('Forbidden')
      return
    }
    const upstream = forward(req)
    upstream.on('response', response => {
      response.on('error', () => res.destroy())
      if (!canCompress(req, response)) {
        res.writeHead(response.statusCode ?? 502, response.headers)
        response.pipe(res)
        return
      }
      const { 'content-length': _, etag, vary, ...headers } = response.headers
      res.writeHead(200, {
        ...headers,
        'content-encoding': 'gzip',
        'vary': [vary, 'Accept-Encoding'].filter(Boolean).join(', '),
        // The bytes differ from those that a strong tag stands for.
        ...etag && { etag: etag.replace(/^(?!W\/)/, 'W/') },
      })
      const gzip = createGzip()
      gzip.on('error', () => res.destroy())
      response.pipe(gzip).pipe(res)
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
    if (!isAllowed(req) || !isSameOrigin(req)) {
      refuse('403 Forbidden')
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
