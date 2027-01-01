/** Edge of the window that the bar with the running agents is at. */
export function useAgentBarPosition () {
  const { value, isConfigured, set: setPosition } = useSetting<AgentBarPosition>('agentBarPosition', 'bottom', config => config.agentBar.position)
  const position = computed(() => value.value === 'top' ? 'top' : 'bottom')

  return { position, isConfigured, setPosition }
}
