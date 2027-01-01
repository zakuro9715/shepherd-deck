/** Edge of a session that the bar with its title and directory is at. */
export function useSessionTitlePosition () {
  const { value, isConfigured, set: setPosition } = useSetting<BarPosition>('sessionTitlePosition', 'top', config => config.sessionTitle.position)
  const position = computed(() => value.value === 'bottom' ? 'bottom' : 'top')

  return { position, isConfigured, setPosition }
}
