import type { SessionChanges, SessionResponse } from '../../shared/types/agent.ts'

/** Completes a response with the entries of the last one. Returns the last one itself if nothing changed. */
export function applySessionChanges (last: SessionResponse | undefined, changes: SessionChanges): SessionResponse {
  const { agent, omitted, kept } = changes
  if (!last || !kept) {return { agent, omitted, entries: changes.entries }}
  const isSame = kept.start === 0 && kept.count === last.entries.length && changes.entries.length === 0
  if (isSame && omitted === last.omitted && JSON.stringify(agent) === JSON.stringify(last.agent)) {return last}
  const entries = isSame ? last.entries : [...last.entries.slice(kept.start, kept.start + kept.count), ...changes.entries]
  return { agent, omitted, entries }
}
