/** The tabs that every session has from the start. */
export function useShownTabs () {
  // Keeps the hidden ones, so that kinds of tabs that are added later show up.
  const saved = useCookie<TabKind[]>('hiddenTabs', { default: () => [], maxAge: 365 * 24 * 60 * 60, sameSite: 'strict' })
  const hidden = useState<TabKind[]>('hiddenTabs', () => saved.value)
  const shownTabs = computed(() => visibleTabKinds(hidden.value))

  function setShownTabs (kinds: TabKind[]) {
    // A session needs at least one.
    if (kinds.length === 0) {return}
    hidden.value = TAB_KINDS.filter(kind => !kinds.includes(kind))
    saved.value = hidden.value
  }

  return { shownTabs, setShownTabs }
}
