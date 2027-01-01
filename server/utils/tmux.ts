import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { readFile, readlink } from 'node:fs/promises'
import { basename } from 'node:path'
import { SendError } from './agents/common.ts'
import { isForeground } from './proc.ts'
import { pastedText } from './shell.ts'

export interface Pane {
  socket: string
  id: string
  session: string
  title: string
  inMode: boolean
}

function tmux (socket: string, args: string[], input?: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = execFile('tmux', ['-S', socket, ...args], { timeout: 5000 }, (error, stdout) => {
      if (error) {
        reject(error)
      } else {
        resolve(stdout)
      }
    })
    // tmux may exit before reading the input, which the callback already reports.
    child.stdin?.on('error', () => {})
    child.stdin?.end(input ?? '')
  })
}

/** Finds the pane whose terminal the process reads from. */
export async function paneOf (pid: number): Promise<Pane | null> {
  try {
    const environ = await readFile(`/proc/${pid}/environ`, 'utf8')
    const socket = environ.split('\0').find(entry => entry.startsWith('TMUX='))?.slice('TMUX='.length).split(',', 1)[0]
    const tty = await readlink(`/proc/${pid}/fd/0`)
    if (!socket) {return null}
    const panes = await tmux(socket, ['list-panes', '-a', '-F', '#{pane_tty} #{pane_id} #{session_id} #{pane_in_mode} #{pane_title}'])
    for (const line of panes.split('\n')) {
      const [paneTty, id, session, mode, ...title] = line.split(' ')
      if (paneTty === tty && id && session) {return { socket, id, session, title: title.join(' '), inMode: mode !== '0' }}
    }
  } catch {
    // The process or tmux has ended.
  }
  return null
}

/** Finds the pane of an agent that is ready for input. */
export async function paneToSendTo (pid: number) {
  const pane = await paneOf(pid)
  if (!pane) {throw new SendError('no-terminal')}
  // In copy mode, keys would go to tmux instead of the agent.
  if (pane.inMode || !await isForeground(pid)) {throw new SendError('terminal-busy')}
  return {
    capture: () => tmux(pane.socket, ['capture-pane', '-p', '-t', pane.id]),
    paste: (text: string) => pasteIntoPane(pane, text),
    write: (data: string) => tmux(pane.socket, ['send-keys', '-t', pane.id, '-l', data]),
  }
}

/** Pastes like a terminal does, so it is up to the program what to do with the text. */
export async function pasteIntoPane ({ socket, id }: Pick<Pane, 'socket' | 'id'>, text: string): Promise<void> {
  const buffer = `agents-dashboard-${randomUUID()}`
  await tmux(socket, ['load-buffer', '-b', buffer, '-'], pastedText(text))
  await tmux(socket, ['paste-buffer', '-p', '-r', '-d', '-b', buffer, '-t', id])
}

/**
 * Command that attaches to the tmux session of an agent. Agents outside of tmux get a session for their directory,
 * which is created when needed and outlives the server.
 */
export function tmuxCommand (cwd: string, pane: Pick<Pane, 'socket' | 'session'> | null): { command: string, args: string[] } {
  if (pane) {return { command: 'tmux', args: ['-S', pane.socket, '-u', 'attach-session', '-t', pane.session] }}
  // Directories can share their name, and tmux does not allow every character.
  const hash = createHash('sha256').update(cwd).digest('hex').slice(0, 6)
  const name = `shepherd-${basename(cwd).replace(/[^\w-]/g, '_')}-${hash}`
  return { command: 'tmux', args: ['-u', 'new-session', '-A', '-s', name, '-c', cwd] }
}
