const hiddenKinds = (shown: TabKind[]) => TAB_KINDS.filter(kind => !shown.includes(kind))

/** The tabs that every session has from the start, and their order. */
export function useShownTabs () {
  // Keeps the hidden ones, so that kinds of tabs that are added later show up.
  const { value: hidden, isConfigured, set: setHidden } = useSetting<TabKind[]>('hiddenTabs', [], ({ tabs }) => tabs.default && hiddenKinds(tabs.default))
  const { value: order, set: setOrder } = useSetting<TabKind[]>('tabOrder', [], ({ tabs }) => tabs.default)
  /** All kinds, including the hidden ones */
  const orderedKinds = computed(() => orderTabKinds(order.value))
  const shownTabs = computed(() => visibleTabKinds(hidden.value, orderedKinds.value))

  function setShown (kind: TabKind, shown: boolean) {
    const kinds = shown ? [...shownTabs.value, kind] : shownTabs.value.filter(other => other !== kind)
    // A session needs at least one.
    if (kinds.length > 0) {setHidden(hiddenKinds(kinds))}
  }

  return {
    shownTabs,
    orderedKinds,
    isConfigured,
    setShown,
    /** Moves a kind up or down by one place. */
    move: (kind: TabKind, offset: -1 | 1) => setOrder(moveTabKind(orderedKinds.value, kind, offset)),
  }
}
