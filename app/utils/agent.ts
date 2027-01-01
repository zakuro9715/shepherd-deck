import { ANTIGRAVITY_LOGO, CLAUDE_LOGO, OPENAI_LOGO } from './agentLogos.ts'

export const agentKey = (agent: AgentSummary) => `${agent.kind}:${agent.id}`

/** The sort is stable, so agents in the same directory keep the API order (status, then newest). */
export function sortByDirectory<T extends AgentSummary> (agents: T[]): T[] {
  return agents.toSorted((a, b) => a.cwd.localeCompare(b.cwd))
}

/** Vuetify draws a list of SVG paths as an icon, besides those with a name. */
export const AGENT_KINDS: Record<AgentKind, { label: string, shortLabel: string, icon: string | string[] }> = {
  claude: { label: 'Claude Code', shortLabel: 'Claude', icon: [CLAUDE_LOGO] },
  codex: { label: 'Codex', shortLabel: 'Codex', icon: [OPENAI_LOGO] },
  agy: { label: 'Antigravity', shortLabel: 'Antigravity', icon: [ANTIGRAVITY_LOGO] },
  shell: { label: 'Terminal', shortLabel: 'Terminal', icon: 'mdi-console' },
}

export const STATUS_STYLES: Record<AgentStatus, { color?: string, icon: string }> = {
  busy: { color: 'info', icon: 'mdi-progress-clock' },
  waiting: { color: 'warning', icon: 'mdi-account-question-outline' },
  idle: { color: 'success', icon: 'mdi-check-circle-outline' },
  unknown: { icon: 'mdi-help-circle-outline' },
}

/** Where the API serves an agent, from the result of `agentKey`. */
export function agentUrl (key: string): string {
  const separator = key.indexOf(':')
  return `/api/agents/${encodeURIComponent(key.slice(0, separator))}/${encodeURIComponent(key.slice(separator + 1))}`
}
