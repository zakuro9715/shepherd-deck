import type { SessionChanges, SessionResponse } from '../../shared/types/agent.ts'
import { createHash } from 'node:crypto'

const MAX_VERSIONS = 100
/** Hashes of the entries of the versions that clients may have, by version */
const versions = new Map<string, string[]>()

const hash = (text: string) => createHash('sha1').update(text).digest('base64url')

/**
 * Leaves out the entries that the client has from `known`, the version of its last response. Sessions grow at the end
 * and lose old entries at the start, so everything from the first difference on is sent again.
 */
export function sessionChanges ({ agent, entries, omitted }: SessionResponse, known?: string): SessionChanges {
  const hashes = entries.map(entry => hash(JSON.stringify(entry)))
  const version = hash(hashes.join(','))
  const old = known === undefined ? undefined : versions.get(known)

  // Re-insert so that the least recently used version is evicted first.
  versions.delete(version)
  versions.set(version, hashes)
  if (versions.size > MAX_VERSIONS) {versions.delete(versions.keys().next().value!)}

  const start = old && hashes.length > 0 ? old.indexOf(hashes[0]!) : -1
  if (!old || start === -1) {return { agent, omitted, version, entries }}
  let count = 1
  while (count < hashes.length && hashes[count] === old[start + count]) {count++}
  return { agent, omitted, version, kept: { start, count }, entries: entries.slice(count) }
}
