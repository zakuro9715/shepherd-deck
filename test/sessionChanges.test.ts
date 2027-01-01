import type { AgentSummary, SessionEntry, SessionResponse } from '../shared/types/agent.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applySessionChanges } from '../app/utils/sessionChanges.ts'
import { sessionChanges } from '../server/utils/sessionChanges.ts'

const agent: AgentSummary = { kind: 'claude', id: '1', title: 'Test', cwd: '/', status: 'idle', updatedAt: 1 }
const entry = (id: number, text = ''): SessionEntry => ({ id: String(id), type: 'message', role: 'user', text })
const session = (...entries: SessionEntry[]): SessionResponse => ({ agent, entries, omitted: 0 })
/** What goes over the network */
// eslint-disable-next-line unicorn/prefer-structured-clone -- JSON leaves out undefined values
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value))

function update (before: SessionResponse, after: SessionResponse) {
  const first = copy(sessionChanges(before))
  const last = applySessionChanges(undefined, first)
  const changes = copy(sessionChanges(after, first.version))
  return { last, changes, result: applySessionChanges(last, changes) }
}

test('an unchanged session is not sent again', () => {
  const { last, changes, result } = update(session(entry(1), entry(2)), session(entry(1), entry(2)))
  assert.deepEqual(changes.entries, [])
  assert.equal(result, last)
})

test('only new and changed entries are sent', () => {
  const after = session(entry(2), entry(3, 'changed'), entry(4))
  const { last, changes, result } = update(session(entry(1), entry(2), entry(3)), after)
  assert.deepEqual(changes.entries, [entry(3, 'changed'), entry(4)])
  assert.deepEqual(result, after)
  assert.equal(result.entries[0], last.entries[1])
})

test('sessions that lose entries at the end, or all of them, stay correct', () => {
  for (const after of [session(entry(1)), session(), session(entry(7))]) {
    assert.deepEqual(update(session(entry(1), entry(2)), after).result, after)
  }
})

test('a changed agent keeps the entries', () => {
  const after = { ...session(entry(1)), agent: { ...agent, status: 'busy' as const } }
  const { last, result } = update(session(entry(1)), after)
  assert.equal(result.agent.status, 'busy')
  assert.equal(result.entries, last.entries)
})

test('an unknown version gets everything', () => {
  const changes = sessionChanges(session(entry(1)), 'unknown')
  assert.equal(changes.kept, undefined)
  assert.equal(changes.entries.length, 1)
})
