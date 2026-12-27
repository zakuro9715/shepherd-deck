export type AgentKind = 'claude' | 'codex' | 'agy'
export type AgentStatus = 'busy' | 'waiting' | 'idle' | 'unknown'

export interface AgentSummary {
  kind: AgentKind
  id: string
  title: string
  cwd: string
  status: AgentStatus
  /** Unix time in milliseconds */
  updatedAt: number
}

export interface ListedAgent extends AgentSummary {
  /** Root of the repository, shared by its worktrees. The working directory outside of repositories. */
  repository: string
}

export interface AgentListResponse {
  agents: ListedAgent[]
  /** Kinds whose local state could not be read */
  errors: AgentKind[]
}

export type StartFailure =
  | 'invalid-directory'
  | 'not-installed'
  /** The session is open in another process, which only ends when asked to */
  | 'running'
  /** A worktree needs a repository */
  | 'not-repository'
  | 'invalid-branch'
  | 'invalid-location'
  /** Git could not create the worktree, and its message says why */
  | 'worktree'
  | 'failed'

export type EndFailure =
  /** Ending the agent could interrupt it, so it has to be forced */
  | 'not-idle'
  /** It is unclear which process shows the agent */
  | 'no-process'
  | 'failed'
