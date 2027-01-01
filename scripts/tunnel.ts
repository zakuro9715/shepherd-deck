#!/usr/bin/env node
import type { AddressInfo } from 'node:net'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createAuthProxy } from './authProxy.ts'

const password = process.env.TUNNEL_PASSWORD
if (!password) {
  console.error('Set TUNNEL_PASSWORD in the environment or in .env.tunnel.')
  process.exit(1)
}

const proxy = createAuthProxy(password, Number(process.env.PORT || 8888))
proxy.listen(0, '127.0.0.1')
await once(proxy, 'listening')

// In the foreground, Tailscale prints the URL and stops serving when it ends.
const tailscale = spawn('tailscale', ['serve', String((proxy.address() as AddressInfo).port)], { stdio: 'inherit' })
tailscale.on('error', error => {
  console.error('Could not run tailscale:', error.message)
  process.exit(1)
})
tailscale.on('exit', code => process.exit(code ?? 1))
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {process.on(signal, () => tailscale.kill(signal))}
