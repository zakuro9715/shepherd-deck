#!/usr/bin/env node
import { spawn } from 'node:child_process'

// Windows decides when the machine sleeps, and takes no request for that from inside of WSL.
const isWsl = !!process.env.WSL_DISTRO_NAME
if (!isWsl) {process.exit()}

/** ES_CONTINUOUS and ES_SYSTEM_REQUIRED, which leave the display alone. The request lasts as long as the thread. */
const SYSTEM_REQUIRED = 0x80_00_00_01

const SCRIPT = `
$ErrorActionPreference = 'Stop'
$signature = '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint flags);'
$kernel = Add-Type -MemberDefinition $signature -Name Power -Namespace ShepherdDeck -PassThru
if ($kernel::SetThreadExecutionState([uint32]${SYSTEM_REQUIRED}) -eq 0) { exit 1 }
[Console]::Out.WriteLine('ready')
[void][Console]::In.ReadToEnd()
`

// Its input closes however this process ends, which ends the script on the side of Windows too.
const powershell = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', SCRIPT], { stdio: ['pipe', 'pipe', 'ignore'] })
let failed = false
function fail () {
  if (!failed) {console.warn('Could not keep Windows awake. It may sleep while the dashboard runs.')}
  failed = true
}

powershell.stdin.on('error', () => {})
powershell.stdout.setEncoding('utf8').on('data', (text: string) => {
  if (text.includes('ready')) {console.log('Windows stays awake while the dashboard runs.')}
})
powershell.on('error', fail)
powershell.on('exit', code => {
  if (code) {fail()}
})
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {process.on(signal, () => process.exit())}
