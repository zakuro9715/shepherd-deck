import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFile, readlink } from 'node:fs/promises'
import { pastedText } from './shell.ts'

export interface Pane {
  socket: string
  id: string
  session: string
  title: string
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
    const panes = await tmux(socket, ['list-panes', '-a', '-F', '#{pane_tty} #{pane_id} #{session_id} #{pane_title}'])
    for (const line of panes.split('\n')) {
      const [paneTty, id, session, ...title] = line.split(' ')
      if (paneTty === tty && id && session) {return { socket, id, session, title: title.join(' ') }}
    }
  } catch {
    // The process or tmux has ended.
  }
  return null
}

/** Pastes like a terminal does, so it is up to the program what to do with the text. */
export async function pasteIntoPane ({ socket, id }: Pick<Pane, 'socket' | 'id'>, text: string): Promise<void> {
  const buffer = `agents-dashboard-${randomUUID()}`
  await tmux(socket, ['load-buffer', '-b', buffer, '-'], pastedText(text))
  await tmux(socket, ['paste-buffer', '-p', '-r', '-d', '-b', buffer, '-t', id])
}
