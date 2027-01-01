import type { AddressInfo } from 'node:net'
import type { TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer, request } from 'node:http'
import { test } from 'node:test'
import { WebSocket, WebSocketServer } from 'ws'
import { createTunnelProxy } from '../scripts/tunnelProxy.ts'

const HOST = 'deck.example.ts.net'
const ORIGIN = `https://${HOST}`
const LOGIN = 'me@example.com'
const MINE = { 'host': HOST, 'tailscale-user-login': LOGIN }

/** Headers of requests that are refused even if they only read */
const STRANGERS: Record<string, string>[] = [
  { host: HOST },
  { ...MINE, 'tailscale-user-login': 'other@example.com' },
  { ...MINE, host: 'evil.example' },
]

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
  const proxy = createTunnelProxy({ host: HOST, login: LOGIN, port: dashboardPort })
  proxy.listen(0, '127.0.0.1')
  await once(proxy, 'listening')
  const { port } = proxy.address() as AddressInfo
  t.after(() => {
    for (const server of [proxy, dashboard]) {
      server.close()
      server.closeAllConnections()
    }
  })

  async function send (method: string, path: string, headers: Record<string, string>) {
    const req = request({ host: '127.0.0.1', port, method, path, headers })
    req.end()
    const [res] = await once(req, 'response')
    let text = ''
    for await (const chunk of res) {text += chunk}
    return { status: res.statusCode, text }
  }
  return { port, dashboardPort, send }
}

test('the tunnel makes requests of the user look local', async t => {
  const { dashboardPort, send } = await start(t)
  const local = { host: `localhost:${dashboardPort}`, origin: `http://localhost:${dashboardPort}` }
  assert.deepEqual(JSON.parse((await send('GET', '/?a=b', MINE)).text), { method: 'GET', url: '/?a=b', host: local.host })
  assert.deepEqual(JSON.parse((await send('POST', '/api/agents', { ...MINE, origin: ORIGIN })).text), { method: 'POST', url: '/api/agents', ...local })
})

test('the tunnel rejects other users, hosts and sites', async t => {
  const { send } = await start(t)
  for (const headers of STRANGERS) {assert.equal((await send('GET', '/', headers)).status, 403)}
  assert.equal((await send('POST', '/api/agents', MINE)).status, 403)
  assert.equal((await send('POST', '/api/agents', { ...MINE, origin: 'https://evil.example' })).status, 403)
})

test('the tunnel only opens WebSockets of its own pages for the user', async t => {
  const { port, dashboardPort } = await start(t)
  const open = (headers: Record<string, string>) => new WebSocket(`ws://127.0.0.1:${port}/api/terminal`, { headers })
  const refused = [...STRANGERS.map(headers => ({ ...headers, origin: ORIGIN })), MINE, { ...MINE, origin: 'https://evil.example' }]
  for (const headers of refused) {
    const [error] = await once(open(headers), 'error')
    assert.match(error.message, /403/)
  }
  const socket = open({ ...MINE, origin: ORIGIN })
  await once(socket, 'open')
  socket.send('hello')
  const [data] = await once(socket, 'message')
  assert.equal(String(data), `http://localhost:${dashboardPort} hello`)
  socket.close()
})
