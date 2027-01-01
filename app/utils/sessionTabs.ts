export const TAB_KINDS = ['conversation', 'screen', 'terminal', 'tmux', 'git'] as const
export type TabKind = typeof TAB_KINDS[number]

export interface SessionTab {
  /** The kind for the tab that every session has, and `terminal-2` or alike for added ones */
  id: string
  kind: TabKind
  number: number
}

/** Returns null for ids that no tab can have. */
export function parseTab (id: unknown): SessionTab | null {
  const [, name, number = '1'] = String(id).match(/^([a-z]+)(?:-([2-9]|[1-9]\d{1,3}))?$/) ?? []
  const kind = TAB_KINDS.find(kind => kind === name)
  return kind ? { id: String(id), kind, number: Number(number) } : null
}

/** Id for another tab of a kind, with the lowest number that is free. */
export function newTabId (added: string[], kind: TabKind): string {
  let number = 2
  while (added.includes(`${kind}-${number}`)) {number++}
  return `${kind}-${number}`
}
