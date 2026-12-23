/**
 * Where a new worktree can be put, with placeholders for the name of the repository and the branch. Relative paths
 * start at the root of the main repository. The first one is the default, which keeps it out of the repository.
 */
export const WORKTREE_LOCATIONS = [
  '../{repository}.worktrees/{branch}',
  '../{repository}-{branch}',
  '.worktrees/{branch}',
  '~/worktrees/{repository}/{branch}',
] as const
