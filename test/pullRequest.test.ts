import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parsePullRequest } from '../server/utils/pullRequest.ts'

const PULL_REQUEST = {
  number: 7, title: 'Add a tab', url: 'https://github.com/a/b/pull/7', state: 'OPEN', isDraft: false, author: { login: 'me' },
  baseRefName: 'main', headRefName: 'tab', body: 'Text', additions: 3, deletions: 1, changedFiles: 2,
  updatedAt: '2027-01-01T00:00:00Z', reviewDecision: '', mergeable: 'MERGEABLE', statusCheckRollup: [],
}
const parse = (changes: object) => parsePullRequest(JSON.stringify({ ...PULL_REQUEST, ...changes }))

test('parsePullRequest reads the state and the review', () => {
  assert.deepEqual(parse({}), {
    number: 7, title: 'Add a tab', url: 'https://github.com/a/b/pull/7', state: 'open', author: 'me', base: 'main', head: 'tab',
    body: 'Text', additions: 3, deletions: 1, changedFiles: 2, updatedAt: '2027-01-01T00:00:00Z', review: null, conflict: false, checks: [],
  })
  assert.equal(parse({ isDraft: true }).state, 'draft')
  // Merged and closed ones stay drafts on GitHub.
  assert.equal(parse({ state: 'MERGED', isDraft: true }).state, 'merged')
  assert.equal(parse({ state: 'CLOSED' }).state, 'closed')
  assert.equal(parse({ reviewDecision: 'CHANGES_REQUESTED' }).review, 'changes-requested')
  assert.ok(parse({ mergeable: 'CONFLICTING' }).conflict)
})

test('parsePullRequest reads check runs and commit statuses', () => {
  const { checks } = parse({ statusCheckRollup: [
    { name: 'test', workflowName: 'CI', status: 'COMPLETED', conclusion: 'SUCCESS', detailsUrl: 'https://example.com/1' },
    { name: 'lint', workflowName: '', status: 'IN_PROGRESS', conclusion: '' },
    { name: 'e2e', status: 'COMPLETED', conclusion: 'TIMED_OUT' },
    { name: 'docs', status: 'COMPLETED', conclusion: 'SKIPPED' },
    { context: 'deploy', state: 'PENDING', targetUrl: 'javascript:alert(1)' },
    { context: 'old', state: 'ERROR' },
  ] })
  assert.deepEqual(checks, [
    { name: 'CI / test', state: 'success', url: 'https://example.com/1' },
    { name: 'lint', state: 'pending', url: null },
    { name: 'e2e', state: 'failure', url: null },
    { name: 'docs', state: 'skipped', url: null },
    { name: 'deploy', state: 'pending', url: null },
    { name: 'old', state: 'failure', url: null },
  ])
})
