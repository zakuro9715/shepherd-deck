import type { AgentSummary } from '../../../shared/types/agent.ts'
import type { HostedAgent } from '../agentHost.ts'
import type { AgentProvider } from './common.ts'
import { readlink } from 'node:fs/promises'
import { basename } from 'node:path'
import { hostedAgents } from '../agentHost.ts'
import { isForeground } from '../proc.ts'
import { SendError } from './common.ts'

async function summarize ({ id, cwd: initialCwd, startedAt, terminal }: HostedAgent): Promise<AgentSummary> {
  const [cwd, isIdle] = await Promise.all([
    readlink(`/proc/${terminal.pid}/cwd`).catch(() => initialCwd),
    isForeground(terminal.pid),
  ])
  return {
    kind: 'shell',
    id: id!,
    title: terminal.title().trim() || basename(cwd) || cwd,
    cwd,
    // Another program has the input while it runs.
    status: isIdle ? 'idle' : 'busy',
    updatedAt: startedAt,
  }
}

/** Shells in terminals of the dashboard, as sessions without an agent. They only exist there. */
export const shellProvider: AgentProvider = {
  kind: 'shell',
  list: () => Promise.all(hostedAgents('shell').map(host => summarize(host))),
  read: async () => [],
  send: async () => {
    throw new SendError('no-terminal')
  },
  screenProcess: async id => hostedAgents('shell').find(host => host.id === id)?.terminal.pid ?? null,
}
