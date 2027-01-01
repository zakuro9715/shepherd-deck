import { readShortcuts } from '../utils/config.ts'

/** Hands the configured shortcuts to the page while it is rendered. */
export default defineEventHandler(async event => {
  if (/^\/(?:api|_)/.test(event.path)) {return}
  event.context.shortcuts = await readShortcuts()
})
