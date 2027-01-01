import { readAgentSession } from '../../../utils/agents/index.ts'
import { sessionChanges } from '../../../utils/sessionChanges.ts'

export default defineEventHandler(async event => {
  const session = await readAgentSession(getRouterParam(event, 'kind') ?? '', getRouterParam(event, 'id') ?? '')
  if (!session) {throw createError({ statusCode: 404, statusMessage: 'Agent is not running' })}
  const { version } = getQuery(event)
  return sessionChanges(session, typeof version === 'string' ? version : undefined)
})
