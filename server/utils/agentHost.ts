import type { AgentKind, AgentSummary, StartFailure } from '../../shared/types/agent.ts'
import type { Terminal } from './terminal.ts'
import { randomUUID } from 'node:crypto'
import { access, constants, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, delimiter, isAbsolute, join } from 'node:path'
import { shellEnvironment } from './shell.ts'
import { createTerminal } from './terminal.ts'

/** An agent that runs in a terminal of the dashboard */
export interface HostedAgent {
  kind: AgentKind
  /** Null until the agent has started a session. It may ask questions before that. */
  id: string | null
  /** Sessions that the agent has left, such as with `/clear` */
  previousIds: string[]
  cwd: string
  startedAt: number
  terminal: Terminal
}

export class StartError extends Error {
  readonly reason: StartFailure

  /** What Git printed */
  readonly detail?: string

  constructor (reason: StartFailure, detail?: string) {
    super(`Could not start the agent: ${reason}`)
    this.reason = reason
    if (detail) {this.detail = detail}
  }
}

/** By process id */
const hosted = new Map<number, HostedAgent>()

export const hostedAgents = (kind: string) => [...hosted.values()].filter(agent => agent.kind === kind)
export const hostedTerminal = (pid: number) => hosted.get(pid)?.terminal

export function closeHostedAgents (): void {
  for (const { terminal } of hosted.values()) {terminal.close()}
}

/** Ids for agents without a session, which nothing else uses */
const pendingId = (pid: number) => `pid-${pid}`

/** Describes an agent that has no session yet. */
export function pendingSummary ({ kind, id, cwd, startedAt, terminal }: HostedAgent): AgentSummary {
  return { kind, id: id ?? pendingId(terminal.pid), title: basename(cwd) || cwd, cwd, status: 'unknown', updatedAt: startedAt }
}

/** Notes that the agent has started a session, or has switched to another one. */
export function setSession (agent: HostedAgent, id: string): void {
  if (agent.id && agent.id !== id) {agent.previousIds.push(agent.id)}
  agent.id = id
}

/** Follows the ids from before the agent had a session, and of sessions that it has left. */
export function currentId (kind: string, id: string): string {
  return hostedAgents(kind).find(agent => pendingId(agent.terminal.pid) === id || agent.previousIds.includes(id))?.id ?? id
}

const COMMANDS: Record<AgentKind, (id: string, resume: boolean) => string[]> = {
  claude: (id, resume) => [resume ? '--resume' : '--session-id', id],
  codex: (id, resume) => resume ? ['resume', id] : [],
  agy: (id, resume) => resume ? ['--conversation', id] : [],
  shell: () => [],
}

/** Set for the programs that an agent starts. An agent started from there would take itself for a part of the other. */
const AGENT_VARIABLES = /^(?:CLAUDECODE|CLAUDE_CODE_.*|CLAUDE_PID|CLAUDE_EFFORT|AI_AGENT)$/

export function agentEnvironment (env: NodeJS.ProcessEnv, ownDirectory: string): NodeJS.ProcessEnv {
  const result = shellEnvironment(env, ownDirectory)
  if (!env.CLAUDECODE) {return result}
  return Object.fromEntries(Object.entries(result).filter(([name]) => !AGENT_VARIABLES.test(name)))
}

async function findExecutable (command: string, path = ''): Promise<string> {
  for (const directory of path.split(delimiter)) {
    const file = join(directory, command)
    try {
      await access(file, constants.X_OK)
      if (isAbsolute(directory)) {return file}
    } catch {
      // Not in this directory
    }
  }
  throw new StartError('not-installed')
}

export async function checkDirectory (value: unknown): Promise<string> {
  const path = typeof value === 'string' ? value.trim().replace(/^~(?=\/|$)/, homedir()) : ''
  const isDirectory = isAbsolute(path) && await stat(path).then(stats => stats.isDirectory(), () => false)
  if (!isDirectory) {throw new StartError('invalid-directory')}
  return path
}

async function findCommand (kind: AgentKind, env: NodeJS.ProcessEnv) {
  return kind === 'shell' ? process.env.SHELL || '/bin/sh' : findExecutable(kind, env.PATH)
}

/** Fails when the command of the agent is missing. */
export async function checkInstalled (kind: AgentKind): Promise<void> {
  await findCommand(kind, agentEnvironment(process.env, process.cwd()))
}

/** Starts an agent in a directory, or continues the given session. Returns its id. */
export async function hostAgent (kind: AgentKind, cwd: string, session?: string): Promise<string> {
  const env = agentEnvironment(process.env, process.cwd())
  const command = await findCommand(kind, env)
  // Of the agents, only Claude lets others choose the id of a new session.
  const id = session ?? (kind === 'claude' || kind === 'shell' ? randomUUID() : null)
  const terminal = createTerminal({ command, args: COMMANDS[kind](id ?? '', !!session), cwd, env }, () => hosted.delete(terminal.pid))
  hosted.set(terminal.pid, { kind, id, previousIds: [], cwd, startedAt: Date.now(), terminal })
  return id ?? pendingId(terminal.pid)
}
