import type { TabKind } from '../../shared/types/config.ts'
import { TAB_KINDS } from '../../shared/types/config.ts'

export interface SessionTab {
  /** The kind for the first tab of a kind, and `terminal-2` or `screen-2@claude:id` for further ones */
  id: string
  kind: TabKind
  number: number
  /** Key of the agent that was started for this tab */
  agent?: string
}

/** All kinds in the given order. Those that it lacks are at the end. */
export function orderTabKinds (order: unknown): TabKind[] {
  const known = Array.isArray(order) ? order.filter((kind): kind is TabKind => TAB_KINDS.includes(kind)) : []
  return [...new Set([...known, ...TAB_KINDS])]
}

/** Swaps a kind with the one before or after it, if there is one. */
export function moveTabKind (kinds: TabKind[], kind: TabKind, offset: -1 | 1): TabKind[] {
  const index = kinds.indexOf(kind)
  const other = kinds[index + offset]
  if (index === -1 || !other) {return kinds}
  return kinds.with(index, other).with(index + offset, kind)
}

/** Kinds that are not hidden. All of them if nothing would be left. */
export function visibleTabKinds (hidden: unknown, kinds: readonly TabKind[] = TAB_KINDS): TabKind[] {
  const visible = kinds.filter(kind => !Array.isArray(hidden) || !hidden.includes(kind))
  return visible.length > 0 ? visible : [...kinds]
}

/** Returns null for ids that no tab can have. */
export function parseTab (id: unknown): SessionTab | null {
  const [, name, number = '1', agent] = String(id).match(/^([a-z]+)(?:-([2-9]|[1-9]\d{1,3})(?:@([a-z]+:.+))?)?$/) ?? []
  const kind = TAB_KINDS.find(kind => kind === name)
  if (!kind || (agent && kind !== 'screen')) {return null}
  return { id: String(id), kind, number: Number(number), ...agent && { agent } }
}

/** Sorts ids as in `order`. Those that it lacks keep their order at the end. */
export function orderTabs (ids: string[], order: string[]): string[] {
  const known = order.filter(id => ids.includes(id))
  return [...new Set([...known, ...ids])]
}

/** Id for another tab of a kind, with the lowest number that is free. */
export function newTabId (added: string[], kind: TabKind, agent?: string): string {
  const taken = new Set(added.map(id => parseTab(id)).filter(tab => tab?.kind === kind).map(tab => tab?.number))
  let number = 2
  while (taken.has(number)) {number++}
  return `${kind}-${number}${agent ? `@${agent}` : ''}`
}
