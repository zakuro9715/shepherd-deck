import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { agyStatus } from '../server/utils/agents/agy.ts'
import { claudeStatus } from '../server/utils/agents/claude.ts'
import { codexStatus } from '../server/utils/agents/codex.ts'
import { parseJsonl } from '../server/utils/jsonl.ts'
import { isLocalRequest } from '../server/utils/localRequest.ts'
import { findRepository, worktreeRepository } from '../server/utils/repository.ts'

test('parseJsonl skips an incomplete last line', () => {
  assert.deepEqual(parseJsonl('{"a":1}\n\n{"b":'), [{ a: 1 }])
})

test('claude: only knows some statuses', () => {
  assert.equal(claudeStatus('busy'), 'busy')
  assert.equal(claudeStatus('something-new'), 'unknown')
})

test('codex: is busy only while the last turn is open', () => {
  const event = (type: string) => ({ type: 'event_msg', payload: { type } })
  assert.equal(codexStatus([]), 'idle')
  assert.equal(codexStatus([event('task_complete'), event('task_started'), event('token_count')]), 'busy')
  assert.equal(codexStatus([event('task_started'), event('task_complete')]), 'idle')
  assert.equal(codexStatus([event('task_started'), event('turn_aborted')]), 'idle')
})

test('agy: derives the status from the last record', () => {
  const planner = (status: string, ...names: string[]) =>
    ({ type: 'PLANNER_RESPONSE', status, tool_calls: names.map(name => ({ name })) })
  assert.equal(agyStatus([]), 'idle')
  assert.equal(agyStatus([planner('DONE'), { type: 'CHECKPOINT', status: 'DONE' }]), 'idle')
  assert.equal(agyStatus([planner('DONE', 'read_file')]), 'busy')
  assert.equal(agyStatus([planner('DONE', 'ask_question')]), 'waiting')
  assert.equal(agyStatus([planner('CANCELED', 'read_file')]), 'idle')
  assert.equal(agyStatus([planner('DONE'), { type: 'USER_INPUT', status: 'DONE' }]), 'busy')
})

test('isLocalRequest rejects other sites', () => {
  assert.ok(isLocalRequest('GET', 'localhost:3000'))
  assert.ok(isLocalRequest('POST', '127.0.0.1:3000', 'http://127.0.0.1:3000'))
  assert.ok(!isLocalRequest('GET', 'evil.example:3000'))
  assert.ok(!isLocalRequest('POST', 'localhost:3000'))
  assert.ok(!isLocalRequest('POST', 'localhost:3000', 'null'))
  assert.ok(!isLocalRequest('POST', 'localhost:3000', 'https://evil.example'))
  assert.ok(!isLocalRequest('POST', 'localhost:3000', 'http://localhost:4000'))
})

test('worktreeRepository resolves the main repository', () => {
  assert.equal(worktreeRepository('/r/.worktrees/a', 'gitdir: /r/.git/worktrees/a\n'), '/r')
  assert.equal(worktreeRepository('/r/.worktrees/a', 'gitdir: ../../.git/worktrees/a\n'), '/r')
  assert.equal(worktreeRepository('/w/a', 'gitdir: /r.git/worktrees/a\n'), '/r.git')
  assert.equal(worktreeRepository('/r/sub', 'gitdir: ../.git/modules/sub\n'), null)
})

test('findRepository searches the parent directories', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agents-dashboard-'))
  try {
    await mkdir(join(root, 'repo/.git'), { recursive: true })
    await mkdir(join(root, 'repo/a/b'), { recursive: true })
    await mkdir(join(root, 'tree/c'), { recursive: true })
    await writeFile(join(root, 'tree/.git'), `gitdir: ${root}/repo/.git/worktrees/tree\n`)
    assert.equal(await findRepository(join(root, 'repo/a/b')), join(root, 'repo'))
    assert.equal(await findRepository(join(root, 'repo/deleted')), join(root, 'repo'))
    assert.equal(await findRepository(join(root, 'tree/c')), join(root, 'repo'))
    assert.equal(await findRepository(''), '')
  } finally {
    await rm(root, { recursive: true })
  }
})
