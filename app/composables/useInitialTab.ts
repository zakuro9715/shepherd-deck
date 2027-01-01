/** The tab that sessions open with. */
export function useInitialTab () {
  const { value, isConfigured, set: setInitialTab } = useSetting<TabKind>('initialTab', TAB_KINDS[0], config => config.tabs.initial)
  const { shownTabs } = useShownTabs()
  const initialTab = computed(() => shownTabs.value.find(kind => kind === value.value) ?? shownTabs.value[0]!)

  return { initialTab, isConfigured, setInitialTab }
}
