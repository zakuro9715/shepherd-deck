import type { AgentStatus, AgentSummary } from '../../../shared/types/agent.ts'
import type {JsonRecord} from '../jsonl.ts';
import type { AgentProvider } from './common.ts'
import { readdir, readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { ownProcesses, processStartTime } from '../proc.ts'

const root = () => process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude')

const KNOWN_STATUSES: AgentStatus[] = ['busy', 'waiting', 'idle']

export function claudeStatus (status: unknown): AgentStatus {
  return KNOWN_STATUSES.find(known => known === status) ?? 'unknown'
}

interface ClaudeSession {
  pid: number
  summary: AgentSummary
}

async function readSession (path: string): Promise<ClaudeSession | null> {
  let session: JsonRecord
  try {
    session = JSON.parse(await readFile(path, 'utf8'))
  } catch {
    // removed or being rewritten
    return null
  }
  const startTime = await processStartTime(session.pid)
  // A different start time means that the pid was reused by another process.
  if (!startTime || (session.procStart && String(session.procStart) !== startTime)) {return null}
  return {
    pid: session.pid,
    summary: {
      kind: 'claude',
      id: session.sessionId,
      title: session.name || session.sessionId,
      cwd: session.cwd ?? '',
      status: claudeStatus(session.status),
      updatedAt: session.updatedAt ?? session.startedAt ?? 0,
    },
  }
}

async function runningSessions (): Promise<ClaudeSession[]> {
  const dir = join(root(), 'sessions')
  const files = (await readdir(dir)).filter(name => /^\d+\.json$/.test(name))
  const sessions = await Promise.all(files.map(name => readSession(join(dir, name))))
  return sessions.filter(session => session !== null).filter(({ pid }) => !ownProcesses.has(pid))
}

export const claudeProvider: AgentProvider = {
  kind: 'claude',
  async list () {
    return (await runningSessions()).map(session => session.summary)
  },
  async screenProcess (id) {
    return (await runningSessions()).find(({ summary }) => summary.id === id)?.pid ?? null
  },
}
