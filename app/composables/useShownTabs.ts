const hiddenKinds = (shown: TabKind[]) => TAB_KINDS.filter(kind => !shown.includes(kind))

/** The tabs that every session has from the start. */
export function useShownTabs () {
  // Keeps the hidden ones, so that kinds of tabs that are added later show up.
  const { value: hidden, isConfigured, set } = useSetting<TabKind[]>('hiddenTabs', [], ({ tabs }) => tabs.default && hiddenKinds(tabs.default))
  const shownTabs = computed(() => visibleTabKinds(hidden.value))

  function setShownTabs (kinds: TabKind[]) {
    // A session needs at least one.
    if (kinds.length > 0) {set(hiddenKinds(kinds))}
  }

  return { shownTabs, isConfigured, setShownTabs }
}
