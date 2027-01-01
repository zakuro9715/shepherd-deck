#!/usr/bin/env node
import type { AddressInfo } from 'node:net'
import { once } from 'node:events'
import localtunnel from 'localtunnel'
import { createAuthProxy } from './authProxy.ts'

const password = process.env.TUNNEL_PASSWORD
if (!password) {
  console.error('Set TUNNEL_PASSWORD in the environment or in .env.tunnel.')
  process.exit(1)
}

const proxy = createAuthProxy(password, Number(process.env.PORT || 8888))
proxy.listen(0, '127.0.0.1')
await once(proxy, 'listening')

const tunnel = await localtunnel({
  port: (proxy.address() as AddressInfo).port,
  subdomain: process.env.TUNNEL_SUBDOMAIN || 'shepherd',
})
tunnel.on('error', (error: Error) => {
  console.error('The tunnel failed:', error.message)
  process.exit(1)
})
console.log(`The dashboard is at ${tunnel.url} and asks for the password.`)
