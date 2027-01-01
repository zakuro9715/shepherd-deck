#!/usr/bin/env node
import type { AddressInfo } from 'node:net'
import { execFile, spawn } from 'node:child_process'
import { once } from 'node:events'
import { setTimeout as sleep } from 'node:timers/promises'
import { promisify } from 'node:util'
import { createTunnelProxy } from './tunnelProxy.ts'

interface TailscaleStatus {
  Self: { DNSName: string, UserID: number }
  User: Record<string, { LoginName: string }>
}

async function readStatus (): Promise<TailscaleStatus> {
  try {
    const { stdout } = await promisify(execFile)('tailscale', ['status', '--json'])
    return JSON.parse(stdout)
  } catch (error) {
    console.error('The tunnel needs Tailscale:', (error as Error).message)
    process.exit(1)
  }
}

const { Self: self, User: users } = await readStatus()
const port = Number(process.env.PORT || 8888)
const proxy = createTunnelProxy({ host: self.DNSName.replace(/\.$/, ''), login: users[self.UserID]!.LoginName, port })
proxy.listen(0, '127.0.0.1')
await once(proxy, 'listening')

// In the foreground, Tailscale prints the URL and stops serving when it ends.
const tailscale = spawn('tailscale', ['serve', String((proxy.address() as AddressInfo).port)], { stdio: ['inherit', 'pipe', 'inherit'] })
tailscale.on('error', error => {
  console.error('Could not run tailscale:', error.message)
  process.exit(1)
})
tailscale.on('exit', code => process.exit(code ?? 1))

/** Nuxt answers with an error status while it starts. */
async function isDashboardReady (): Promise<boolean> {
  try {
    const { ok } = await fetch(`http://127.0.0.1:${port}/layers.css`, { signal: AbortSignal.timeout(5000) })
    return ok
  } catch {
    return false
  }
}

let output = ''
let announced = false
tailscale.stdout.setEncoding('utf8').on('data', async (text: string) => {
  process.stdout.write(text)
  if (announced) {return}
  output += text
  const url = /https:\/\/\S+\.ts\.net\S*(?=\s)/.exec(output)?.[0]
  if (!url) {return}
  announced = true
  // Otherwise the output of the starting server would bury it.
  while (!await isDashboardReady()) {await sleep(1000)}
  console.log(`\n  ➜ Tunnel: ${url}\n`)
})

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {process.on(signal, () => tailscale.kill(signal))}
