import type { TerminalServerMessage } from '../shared/types/terminal.ts'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { closeShells, viewShell } from '../server/utils/terminal.ts'
import { tmuxCommand } from '../server/utils/tmux.ts'

test('tmuxCommand attaches to the session of an agent', () => {
  assert.deepEqual(tmuxCommand('/x', { socket: '/s', session: '$3' }).args, ['-S', '/s', '-u', 'attach-session', '-t', '$3'])
})

test('tmuxCommand names a session after the directory', () => {
  const name = (cwd: string) => tmuxCommand(cwd, null).args[4]!
  assert.match(name('/a/my.app:1'), /^shepherd-my_app_1-[\da-f]{6}$/)
  assert.equal(name('/a/x'), name('/a/x'))
  assert.notEqual(name('/a/x'), name('/b/x'))
})

test('a different program takes the place of the one before', async () => {
  let text = ''
  const send = (message: TerminalServerMessage) => {
    text += 'data' in message ? message.data : `<${message.type}>`
  }
  const program = (word: string) => ({ command: '/bin/sh', args: ['-c', `echo ${word}; exec cat`] })
  const shows = async (expected: string) => {
    for (let i = 0; i < 100 && !text.includes(expected); i++) {await sleep(50)}
    assert.ok(text.includes(expected), expected)
  }
  try {
    viewShell('p', 'tmux', '/', send, program('first'))
    await shows('first')
    viewShell('p', 'tmux', '/', () => {}, program('first'))
    await sleep(100)
    assert.ok(!text.includes('<exit>'))
    viewShell('p', 'tmux', '/', send, program('second'))
    await shows('<exit>')
    await shows('second')
  } finally {
    closeShells('p')
  }
})

test('a tmux session outlives its tab',async () => {
  const directory = realpathSync(mkdtempSync(join(tmpdir(), 'tmux-test-')))
  const before = process.env.TMUX_TMPDIR
  // Keeps the sessions of the user out of this.
  process.env.TMUX_TMPDIR = directory
  const { TMUX: _, ...env } = process.env
  const tmux = (...args: string[]) => execFileSync('tmux', args, { env, encoding: 'utf8' }).trim()
  try {
    const program = tmuxCommand(directory, null)
    for (let round = 0; round < 2; round++) {
      let text = ''
      viewShell('t', 'tmux', directory, (message: TerminalServerMessage) => {
        text += 'data' in message ? message.data : ''
      }, program)
      for (let i = 0; i < 100 && !text.includes('shepherd-'); i++) {await sleep(50)}
      assert.ok(text.includes('shepherd-'))
      closeShells('t')
      for (let i = 0; i < 100 && tmux('list-clients'); i++) {await sleep(50)}
      assert.equal(tmux('list-sessions', '-F', '#{session_name} #{session_path}'), `${program.args[4]} ${directory}`)
    }
  } finally {
    closeShells('t')
    try {
      tmux('kill-server')
    } catch {
      // It did not start.
    }
    if (before === undefined) {delete process.env.TMUX_TMPDIR} else {process.env.TMUX_TMPDIR = before}
    rmSync(directory, { recursive: true, force: true })
  }
})
