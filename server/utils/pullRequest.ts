import type { CheckState, PullRequest, PullRequestCheck, PullRequestResponse } from '../../shared/types/pullRequest.ts'
import { execFile } from 'node:child_process'
import { stat } from 'node:fs/promises'
import { shellEnvironment } from './shell.ts'

const TIMEOUT = 20_000

const FIELDS = [
  'number', 'title', 'url', 'state', 'isDraft', 'author', 'baseRefName', 'headRefName', 'body', 'additions', 'deletions',
  'changedFiles', 'updatedAt', 'reviewDecision', 'mergeable', 'statusCheckRollup',
]

/** A check run has a status and a conclusion, and a commit status only has a state. */
interface GhCheck {
  name?: string
  workflowName?: string
  status?: string
  conclusion?: string
  detailsUrl?: string
  context?: string
  state?: string
  targetUrl?: string
}

interface GhPullRequest {
  number: number
  title: string
  url: string
  state: 'OPEN' | 'MERGED' | 'CLOSED'
  isDraft: boolean
  author: { login: string } | null
  baseRefName: string
  headRefName: string
  body: string
  additions: number
  deletions: number
  changedFiles: number
  updatedAt: string
  reviewDecision: string
  mergeable: string
  statusCheckRollup: GhCheck[] | null
}

const REVIEWS: Record<string, PullRequest['review']> = {
  APPROVED: 'approved',
  CHANGES_REQUESTED: 'changes-requested',
  REVIEW_REQUIRED: 'required',
}

function checkState ({ status, conclusion, state }: GhCheck): CheckState {
  const result = state ?? (status === 'COMPLETED' ? conclusion : 'PENDING')
  if (result === 'SUCCESS') {return 'success'}
  if (result === 'SKIPPED' || result === 'NEUTRAL') {return 'skipped'}
  return result === 'PENDING' || result === 'EXPECTED' ? 'pending' : 'failure'
}

function parseCheck (check: GhCheck): PullRequestCheck {
  const url = check.detailsUrl || check.targetUrl
  return {
    name: [check.workflowName, check.name ?? check.context].filter(Boolean).join(' / '),
    state: checkState(check),
    // Anyone who can set a status chooses its URL.
    url: url && /^https?:\/\//.test(url) ? url : null,
  }
}

/** Parses the output of `gh pr view --json`. */
export function parsePullRequest (output: string): PullRequest {
  const data: GhPullRequest = JSON.parse(output)
  const { number, title, url, body, additions, deletions, changedFiles, updatedAt } = data
  return {
    number, title, url, body, additions, deletions, changedFiles, updatedAt,
    state: data.state === 'OPEN' ? (data.isDraft ? 'draft' : 'open') : (data.state === 'MERGED' ? 'merged' : 'closed'),
    author: data.author?.login ?? 'ghost',
    base: data.baseRefName,
    head: data.headRefName,
    review: REVIEWS[data.reviewDecision] ?? null,
    conflict: data.mergeable === 'CONFLICTING',
    checks: (data.statusCheckRollup ?? []).map(check => parseCheck(check)),
  }
}

/** Finds the pull request of the branch that is checked out in the directory. */
export async function findPullRequest (cwd: string): Promise<PullRequestResponse> {
  // Otherwise a missing directory looks like a missing command.
  if (!await stat(cwd).then(() => true, () => false)) {return { failure: 'failed', message: `${cwd} does not exist` }}
  return new Promise(resolve => {
    // Nobody could answer a prompt.
    const env = { ...shellEnvironment(process.env, process.cwd()), GH_PROMPT_DISABLED: '1', NO_COLOR: '1' }
    const options = { cwd, env, timeout: TIMEOUT, maxBuffer: 16 * 1024 * 1024 }
    execFile('gh', ['pr', 'view', '--json', FIELDS.join(',')], options, (error, stdout, stderr) => {
      if (!error) {
        resolve({ pullRequest: parsePullRequest(stdout) })
      } else if (error.code === 'ENOENT') {
        resolve({ failure: 'not-installed' })
      } else if (stderr.startsWith('no pull requests found')) {
        resolve({ pullRequest: null })
      } else {
        resolve({ failure: 'failed', message: error.killed ? 'Timed out' : stderr.trim() || error.message })
      }
    })
  })
}
