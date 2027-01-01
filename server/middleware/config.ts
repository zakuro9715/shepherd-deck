import { readConfig } from '../utils/config.ts'

/** Hands the configuration to the page while it is rendered. */
export default defineEventHandler(async event => {
  if (/^\/(?:api|_)/.test(event.path)) {return}
  event.context.configFile = await readConfig()
})
