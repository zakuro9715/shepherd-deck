import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newTabId, parseTab, visibleTabKinds } from '../app/utils/sessionTabs.ts'
import { TAB_KINDS } from '../shared/types/config.ts'

test('parseTab only accepts ids of tabs', () => {
  assert.deepEqual(parseTab('git'), { id: 'git', kind: 'git', number: 1 })
  assert.deepEqual(parseTab('terminal-12'), { id: 'terminal-12', kind: 'terminal', number: 12 })
  assert.deepEqual(parseTab('screen-2@claude:a-1'), { id: 'screen-2@claude:a-1', kind: 'screen', number: 2, agent: 'claude:a-1' })
  for (const id of ['screen@claude:a', 'screen-2@', 'screen-2@x', 'git-2@claude:a', '', 'x', 'x-2', 'git-', 'git-0', 'git-1', 'git-02', 'git-2-3', null, 2]) {assert.equal(parseTab(id), null)}
})

test('newTabId fills gaps', () => {
  assert.equal(newTabId([], 'terminal'), 'terminal-2')
  assert.equal(newTabId(['terminal-2', 'git-3', 'terminal-4'], 'terminal'), 'terminal-3')
  assert.equal(newTabId(['screen-2@claude:a'], 'screen', 'codex:b'), 'screen-3@codex:b')
})

test('visibleTabKinds never leaves a session without tabs', () => {
  assert.deepEqual(visibleTabKinds(['git', 'x']), TAB_KINDS.filter(kind => kind !== 'git'))
  for (const hidden of [[], [...TAB_KINDS], null, 'git']) {assert.deepEqual(visibleTabKinds(hidden), [...TAB_KINDS])}
})
