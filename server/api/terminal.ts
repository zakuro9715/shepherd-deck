import type { TerminalServerMessage } from '../../shared/types/terminal.ts'
import type { TerminalView } from '../utils/terminal.ts'
import { findAgent, findAgentScreen } from '../utils/agents/index.ts'
import { viewAgentScreen } from '../utils/agentScreen.ts'
import { isLocalRequest } from '../utils/localRequest.ts'
import { closeShells, viewShell } from '../utils/terminal.ts'
import { tmuxCommand } from '../utils/tmux.ts'

const views = new Map<string, { agent: string, view: TerminalView }>()

function parseKey (key: string): [kind: string, id: string] {
  const separator = key.indexOf(':')
  return [key.slice(0, separator), key.slice(separator + 1)]
}

export default defineWebSocketHandler({
  // Middleware does not see upgrades, and browsers let any site open a WebSocket here. The method makes this check
  // the origin, which it only does for requests that change something.
  upgrade ({ headers }) {
    if (!isLocalRequest('POST', headers.get('host') ?? undefined, headers.get('origin') ?? undefined)) {
      return new Response('Forbidden', { status: 403 })
    }
  },
  async open (peer) {
    const send = (message: TerminalServerMessage) => {
      peer.send(JSON.stringify(message))
    }
    try {
      const query = new URL(peer.request.url, 'http://localhost').searchParams
      const agent = query.get('agent') ?? ''
      const running = await findAgent(...parseKey(agent))
      if (!running) {
        send({ type: 'not-running' })
        return
      }
      const requested = query.get('view')
      const ofAgent = requested === 'agent'
      const found = ofAgent || requested === 'tmux' ? await findAgentScreen(running) : null
      const screen = ofAgent ? found : null
      // `own-tmux` leaves out the session of the agent.
      const program = requested === 'tmux' || requested === 'own-tmux' ? tmuxCommand(running.cwd, found && 'pane' in found ? found.pane : null) : undefined
      if (ofAgent && !screen) {
        send({ type: 'no-terminal' })
        return
      }
      // The page may have been left in the meantime.
      if (peer.websocket.readyState !== 1) {return}
      let view: TerminalView
      if (!screen) {
        view = viewShell(agent, query.get('shell') ?? '', running.cwd, send, program)
      } else if ('terminal' in screen) {
        view = screen.terminal.attach(send)
      } else {
        view = viewAgentScreen(screen.pid, screen.pane, send)
      }
      views.set(peer.id, { agent, view })
    } catch (error) {
      console.error('Failed to open a terminal', error)
      send({ type: 'failed' })
    }
  },
  message (peer, message) {
    views.get(peer.id)?.view.receive(message.json())
  },
  async close (peer) {
    const closed = views.get(peer.id)
    views.delete(peer.id)
    closed?.view.detach()
    // Without the agent, there is no way back to its shells.
    const isWatched = () => [...views.values()].some(({ agent }) => agent === closed?.agent)
    if (closed && !isWatched() && !await findAgent(...parseKey(closed.agent)) && !isWatched()) {closeShells(closed.agent)}
  },
})
