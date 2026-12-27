import { endAgent, EndError } from '../../../utils/agents/index.ts'

export default defineEventHandler(async event => {
  const force = getQuery(event).force === 'true'
  try {
    await endAgent(getRouterParam(event, 'kind') ?? '', getRouterParam(event, 'id') ?? '', force)
  } catch (error) {
    if (!(error instanceof EndError)) {throw error}
    throw createError({ statusCode: 409, statusMessage: 'Not ended', data: { reason: error.reason } })
  }
  return { ended: true }
})
