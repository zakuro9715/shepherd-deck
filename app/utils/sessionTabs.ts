export const TAB_KINDS = ['conversation', 'screen', 'terminal', 'tmux', 'git'] as const
export type TabKind = typeof TAB_KINDS[number]

export interface SessionTab {
  /** The kind for the first tab of a kind, and `terminal-2` or `screen-2@claude:id` for further ones */
  id: string
  kind: TabKind
  number: number
  /** Key of the agent that was started for this tab */
  agent?: string
}

/** Kinds that are not hidden. All of them if nothing would be left. */
export function visibleTabKinds (hidden: unknown): TabKind[] {
  const kinds = TAB_KINDS.filter(kind => !Array.isArray(hidden) || !hidden.includes(kind))
  return kinds.length > 0 ? kinds : [...TAB_KINDS]
}

/** Returns null for ids that no tab can have. */
export function parseTab (id: unknown): SessionTab | null {
  const [, name, number = '1', agent] = String(id).match(/^([a-z]+)(?:-([2-9]|[1-9]\d{1,3})(?:@([a-z]+:.+))?)?$/) ?? []
  const kind = TAB_KINDS.find(kind => kind === name)
  if (!kind || (agent && kind !== 'screen')) {return null}
  return { id: String(id), kind, number: Number(number), ...agent && { agent } }
}

/** Id for another tab of a kind, with the lowest number that is free. */
export function newTabId (added: string[], kind: TabKind, agent?: string): string {
  const taken = new Set(added.map(id => parseTab(id)).filter(tab => tab?.kind === kind).map(tab => tab?.number))
  let number = 2
  while (taken.has(number)) {number++}
  return `${kind}-${number}${agent ? `@${agent}` : ''}`
}
