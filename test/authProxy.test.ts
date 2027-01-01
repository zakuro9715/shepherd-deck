import type { AddressInfo } from 'node:net'
import type { TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer, request } from 'node:http'
import { test } from 'node:test'
import { WebSocket, WebSocketServer } from 'ws'
import { createAuthProxy, LOGIN_PATH } from '../scripts/authProxy.ts'

const PASSWORD = 'correct horse battery'
const HOST = 'deck.example'
const ORIGIN = `https://${HOST}`

async function start (t: TestContext) {
  const dashboard = createServer((req, res) => {
    res.end(JSON.stringify({ method: req.method, url: req.url, host: req.headers.host, origin: req.headers.origin }))
  })
  new WebSocketServer({ server: dashboard }).on('connection', (socket, req) => {
    socket.on('message', data => socket.send(`${req.headers.origin} ${data}`))
  })
  dashboard.listen(0, '127.0.0.1')
  await once(dashboard, 'listening')
  const dashboardPort = (dashboard.address() as AddressInfo).port
  const proxy = createAuthProxy(PASSWORD, dashboardPort)
  proxy.listen(0, '127.0.0.1')
  await once(proxy, 'listening')
  const { port } = proxy.address() as AddressInfo
  t.after(() => {
    for (const server of [proxy, dashboard]) {
      server.close()
      server.closeAllConnections()
    }
  })

  async function send (method: string, path: string, headers: Record<string, string> = {}, body = '') {
    const req = request({ host: '127.0.0.1', port, method, path, headers: { host: HOST, ...headers } })
    req.end(body)
    const [res] = await once(req, 'response')
    let text = ''
    for await (const chunk of res) {text += chunk}
    return { status: res.statusCode, cookie: res.headers['set-cookie']?.[0] as string | undefined, text }
  }
  const logIn = (password: string, origin = ORIGIN) =>
    send('POST', LOGIN_PATH, { origin }, new URLSearchParams({ password }).toString())
  return { port, dashboardPort, send, logIn }
}

test('the proxy only passes requests on after logging in', async t => {
  const { dashboardPort, send, logIn } = await start(t)
  for (const path of ['/', '/api/agents', '/_nuxt/@vite/client']) {
    const { status, text } = await send('GET', path)
    assert.equal(status, 401)
    assert.match(text, /type="password"/)
  }
  assert.equal((await send('GET', '/', { cookie: '__Host-shepherd-tunnel=made-up' })).status, 401)
  const wrong = await logIn('wrong')
  assert.equal(wrong.status, 401)
  assert.equal(wrong.cookie, undefined)

  const { status, cookie } = await logIn(PASSWORD)
  assert.equal(status, 303)
  assert.match(cookie!, /HttpOnly; Secure; SameSite=Lax/)
  const response = await send('POST', '/api/agents?a=b', { cookie: cookie!.split(';', 1)[0]!, origin: ORIGIN }, '{}')
  assert.deepEqual(JSON.parse(response.text), {
    method: 'POST', url: '/api/agents?a=b', host: `localhost:${dashboardPort}`, origin: `http://localhost:${dashboardPort}`,
  })
})

test('the proxy rejects changes from other sites', async t => {
  const { send, logIn } = await start(t)
  assert.equal((await logIn(PASSWORD, 'https://evil.example')).status, 403)
  const cookie = (await logIn(PASSWORD)).cookie!.split(';', 1)[0]!
  assert.equal((await send('POST', '/api/agents', { cookie, origin: 'https://evil.example' })).status, 403)
  assert.equal((await send('POST', '/api/agents', { cookie })).status, 403)
})

test('the proxy limits failed logins', async t => {
  const { send, logIn } = await start(t)
  const cookie = (await logIn(PASSWORD)).cookie!.split(';', 1)[0]!
  for (let i = 0; i < 10; i++) {assert.equal((await logIn('wrong')).status, 401)}
  assert.equal((await logIn(PASSWORD)).status, 429)
  assert.equal((await send('GET', '/', { cookie })).status, 200)
})

test('the proxy only opens WebSockets of its own pages after logging in', async t => {
  const { port, dashboardPort, logIn } = await start(t)
  const cookie = (await logIn(PASSWORD)).cookie!.split(';', 1)[0]!
  const open = (headers: Record<string, string>) => new WebSocket(`ws://127.0.0.1:${port}/api/terminal`, { headers: { host: HOST, ...headers } })
  const refusals: [Record<string, string>, RegExp][] = [
    [{ origin: ORIGIN }, /401/],
    [{ cookie }, /403/],
    [{ cookie, origin: 'https://evil.example' }, /403/],
  ]
  for (const [headers, status] of refusals) {
    const [error] = await once(open(headers), 'error')
    assert.match(error.message, status)
  }
  const socket = open({ cookie, origin: ORIGIN })
  await once(socket, 'open')
  socket.send('hello')
  const [data] = await once(socket, 'message')
  assert.equal(String(data), `http://localhost:${dashboardPort} hello`)
  socket.close()
})
