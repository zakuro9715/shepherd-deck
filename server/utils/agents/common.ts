import type { AgentKind, AgentSummary } from '../../../shared/types/agent.ts'

export interface AgentProvider {
  kind: AgentKind
  list: () => Promise<AgentSummary[]>
  /** Finds the process that shows the agent in a terminal, or null when it is unknown or gone */
  screenProcess: (id: string) => Promise<number | null>
}
