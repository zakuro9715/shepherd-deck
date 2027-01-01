import { findAgent } from '../../../../utils/agents/index.ts'
import { findPullRequest } from '../../../../utils/pullRequest.ts'

export default defineEventHandler(async event => {
  const agent = await findAgent(getRouterParam(event, 'kind') ?? '', getRouterParam(event, 'id') ?? '')
  if (!agent) {throw createError({ statusCode: 404, statusMessage: 'Agent is not running' })}
  return findPullRequest(agent.cwd)
})
