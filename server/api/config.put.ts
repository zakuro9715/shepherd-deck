import { ConfigError, writeConfigText } from '../utils/config.ts'

export default defineEventHandler(async event => {
  const body = await readBody<{ text?: unknown, previous?: unknown } | undefined>(event)
  try {
    return await writeConfigText(body?.text, body?.previous)
  } catch (error) {
    if (!(error instanceof ConfigError)) {throw error}
    throw createError({
      statusCode: error.failure.reason === 'invalid' ? 400 : 409,
      statusMessage: 'Not saved',
      data: error.failure,
    })
  }
})
