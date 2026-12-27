import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newTabId, parseTab } from '../app/utils/sessionTabs.ts'

test('parseTab only accepts ids of tabs', () => {
  assert.deepEqual(parseTab('git'), { id: 'git', kind: 'git', number: 1 })
  assert.deepEqual(parseTab('terminal-12'), { id: 'terminal-12', kind: 'terminal', number: 12 })
  for (const id of ['', 'x', 'x-2', 'git-', 'git-0', 'git-1', 'git-02', 'git-2-3', null, 2]) {assert.equal(parseTab(id), null)}
})

test('newTabId fills gaps', () => {
  assert.equal(newTabId([], 'terminal'), 'terminal-2')
  assert.equal(newTabId(['terminal-2', 'git-3', 'terminal-4'], 'terminal'), 'terminal-3')
})
