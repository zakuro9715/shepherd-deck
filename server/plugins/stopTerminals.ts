import { closeHostedAgents } from '../utils/agentHost.ts'
import { closeAllShells } from '../utils/terminal.ts'

function stopAll () {
  closeAllShells()
  closeHostedAgents()
}

// Nobody could stop the shells and agents from the dashboard after the server has ended.
export default defineNitroPlugin(nitro => {
  nitro.hooks.hook('close', stopAll)
  process.once('exit', stopAll)
})
