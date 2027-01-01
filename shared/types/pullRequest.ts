export type CheckState = 'success' | 'failure' | 'pending' | 'skipped'

export interface PullRequestCheck {
  name: string
  state: CheckState
  url: string | null
}

export interface PullRequest {
  number: number
  title: string
  url: string
  state: 'open' | 'draft' | 'merged' | 'closed'
  author: string
  /** Branch that it is merged into */
  base: string
  head: string
  /** Markdown */
  body: string
  additions: number
  deletions: number
  changedFiles: number
  updatedAt: string
  review: 'approved' | 'changes-requested' | 'required' | null
  conflict: boolean
  checks: PullRequestCheck[]
}

export type PullRequestResponse =
  /** Null when the branch has none */
  | { pullRequest: PullRequest | null }
  | { failure: 'not-installed' }
  /** What the GitHub CLI printed */
  | { failure: 'failed', message: string }
