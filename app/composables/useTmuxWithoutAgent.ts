/** Whether the tmux tabs show a session of their own, instead of the one that the agent runs in. */
export function useTmuxWithoutAgent () {
  const saved = useCookie<boolean>('tmuxWithoutAgent', { default: () => true, maxAge: 365 * 24 * 60 * 60, sameSite: 'strict' })
  const withoutAgent = useState('tmuxWithoutAgent', () => saved.value)

  function setWithoutAgent (value: boolean) {
    withoutAgent.value = value
    saved.value = value
  }

  return { withoutAgent, setWithoutAgent }
}
