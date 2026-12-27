import { closeShell } from '../../../../../utils/terminal.ts'

export default defineEventHandler(event => {
  closeShell(`${getRouterParam(event, 'kind')}:${getRouterParam(event, 'id')}`, getRouterParam(event, 'shell') ?? '')
  return { closed: true }
})
