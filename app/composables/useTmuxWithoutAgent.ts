/** Whether the tmux tabs show a session of their own, instead of the one that the agent runs in. */
export function useTmuxWithoutAgent () {
  const { value: withoutAgent, isConfigured, set: setWithoutAgent } = useSetting('tmuxWithoutAgent', true, config => config.tabs.tmuxWithoutAgent)
  return { withoutAgent, isConfigured, setWithoutAgent }
}
