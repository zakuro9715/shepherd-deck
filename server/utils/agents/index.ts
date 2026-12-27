import type { AgentKind, AgentListResponse, AgentStatus, AgentSummary, EndFailure } from '../../../shared/types/agent.ts'
import type { Terminal } from '../terminal.ts'
import type { Pane } from '../tmux.ts'
import type { AgentProvider } from './common.ts'
import { setTimeout as sleep } from 'node:timers/promises'
import { checkDirectory, checkInstalled, currentId, hostAgent, hostedAgents, pendingSummary, setSession, StartError } from '../agentHost.ts'
import { findRoot, gitAddWorktree, GitError, isBranchName } from '../git.ts'
import { processStartTime } from '../proc.ts'
import { findRepository } from '../repository.ts'
import { paneOf } from '../tmux.ts'
import { agyProvider } from './agy.ts'
import { claudeProvider } from './claude.ts'
import { codexProvider } from './codex.ts'

const providers = [claudeProvider, codexProvider, agyProvider]
const findProvider = (kind: unknown) => providers.find(provider => provider.kind === kind)

/** Lists the agents of one kind, including those in the dashboard that have no session yet. */
async function listKind (provider: AgentProvider): Promise<AgentSummary[]> {
  const hosted = hostedAgents(provider.kind)
  const agents = await provider.list().catch(error => {
    // The state directory does not exist before the tool was used for the first time.
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {return []}
    throw error
  })
  const pending = await Promise.all(hosted.map(async host => {
    if (agents.some(({ id }) => id === host.id)) {return []}
    for (const { id } of agents) {
      if (await provider.screenProcess(id).catch(() => null) === host.terminal.pid) {
        setSession(host, id)
        return []
      }
    }
    return [pendingSummary(host)]
  }))
  return [...agents, ...pending.flat()]
}

const STATUS_ORDER: AgentStatus[] = ['busy', 'waiting', 'idle', 'unknown']

export async function listAgents (): Promise<AgentListResponse> {
  const response: AgentListResponse = { agents: [], errors: [] }
  await Promise.all(providers.map(async provider => {
    try {
      const agents = await listKind(provider)
      response.agents.push(...await Promise.all(agents.map(async agent =>
        ({ ...agent, repository: await findRepository(agent.cwd) }))))
    } catch (error) {
      console.error(`Failed to list ${provider.kind} agents`, error)
      response.errors.push(provider.kind)
    }
  }))
  response.agents.sort((a, b) =>
    STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || b.updatedAt - a.updatedAt)
  return response
}

export async function findAgent (kind: string, id: string): Promise<AgentSummary | undefined> {
  const provider = findProvider(kind)
  const agents = provider ? await listKind(provider) : []
  // A session that an agent has left can be open in another one.
  return agents.find(agent => agent.id === id) ?? agents.find(agent => agent.id === currentId(kind, id))
}

type AgentScreen = { terminal: Terminal } | { pid: number, pane: Pane }

/** Finds the terminal that shows a running agent, in the dashboard or in tmux. */
export async function findAgentScreen ({ kind, id }: AgentSummary): Promise<AgentScreen | null> {
  const host = hostedAgents(kind).find(host => pendingSummary(host).id === id)
  if (host) {return { terminal: host.terminal }}
  const pid = await findProvider(kind)?.screenProcess(id)
  const pane = pid ? await paneOf(pid) : null
  return pid && pane ? { pid, pane } : null
}

const EXIT_TIMEOUT = 10_000

/** Ends the process that has a session open, and waits until it is gone. */
async function endProcess (pid: number): Promise<void> {
  const startTime = await processStartTime(pid)
  if (startTime === null) {return}
  process.kill(pid, 'SIGTERM')
  const deadline = Date.now() + EXIT_TIMEOUT
  while (await processStartTime(pid) === startTime) {
    if (Date.now() > deadline) {throw new StartError('running')}
    await sleep(100)
  }
}

export class EndError extends Error {
  readonly reason: EndFailure

  constructor (reason: EndFailure, options?: ErrorOptions) {
    super(`Could not end the agent: ${reason}`, options)
    this.reason = reason
  }
}

/** Ends an agent, wherever it runs. Its session can be resumed later. Only `force` ends one that may be at work. */
export async function endAgent (kind: string, id: string, force: boolean): Promise<void> {
  const agent = await findAgent(kind, id)
  if (!agent) {return}
  if (!force && agent.status !== 'idle') {throw new EndError('not-idle')}
  try {
    const host = hostedAgents(kind).find(host => pendingSummary(host).id === agent.id)
    // Threads of Codex share a process, so this is the terminal that shows the thread.
    const pid = host?.terminal.pid ?? await findProvider(kind)!.screenProcess(agent.id)
    if (!pid) {
      // It can end by itself in the meantime.
      if (!await findAgent(kind, id)) {return}
      throw new EndError('no-process')
    }
    await endProcess(pid)
  } catch (error) {
    if (error instanceof EndError) {throw error}
    if ((error as NodeJS.ErrnoException).code === 'ESRCH') {return}
    console.error(`Failed to end a ${kind} agent`, error)
    throw new EndError('failed', { cause: error })
  }
}

const SESSION_ID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/

/** Creates a worktree for a new agent. Returns its path. */
async function createWorktree (kind: AgentKind, directory: string, branch: unknown, location: unknown): Promise<string> {
  const name = typeof branch === 'string' ? branch.trim() : ''
  if (!name || !await isBranchName(name)) {throw new StartError('invalid-branch')}
  const place = typeof location === 'string' ? location.trim() : undefined
  if (location !== undefined && (!place || place.includes('\0'))) {throw new StartError('invalid-location')}
  if (!await findRoot(directory)) {throw new StartError('not-repository')}
  // Otherwise the worktree would be left behind without an agent.
  await checkInstalled(kind)
  try {
    return await gitAddWorktree(directory, name, place)
  } catch (error) {
    if (!(error instanceof GitError)) {throw error}
    throw new StartError('worktree', 'message' in error.failure ? error.failure.message : undefined)
  }
}

/**
 * Starts an agent in a terminal of the dashboard, or continues a session there. With the name of a new branch as
 * `worktree`, the agent starts in a new worktree of the repository, at `location` if that is given.
 */
export async function startAgent (
  { kind, cwd, resume, takeover, worktree, location }: Record<string, unknown>,
): Promise<{ kind: AgentKind, id: string }> {
  const provider = findProvider(kind)
  if (!provider || (resume !== undefined && !(typeof resume === 'string' && SESSION_ID.test(resume)))) {
    throw new StartError('failed')
  }
  // Sessions belong to the directory they were started in.
  if (resume !== undefined && worktree !== undefined) {throw new StartError('failed')}
  const directory = await checkDirectory(cwd)
  const running = resume ? await findAgent(provider.kind, resume) : undefined
  // Otherwise the agent has left this session.
  if (running && running.id === resume) {
    const screen = await findAgentScreen(running)
    if (screen) {throw new StartError('running')}
    // Several terminals can show the same thread of Codex. The others would get into each other's way.
    if (provider.kind !== 'codex') {
      const pid = await provider.screenProcess(running.id)
      if (takeover !== true || !pid) {throw new StartError('running')}
      await endProcess(pid)
    }
  }
  const target = worktree === undefined ? directory : await createWorktree(provider.kind, directory, worktree, location)
  return { kind: provider.kind, id: await hostAgent(provider.kind, target, resume) }
}
