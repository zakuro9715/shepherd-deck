/** The tab that sessions open with. */
export function useInitialTab () {
  // A cookie, so that the server already renders the right tab.
  const saved = useCookie<string>('initialTab', { default: () => TAB_KINDS[0], maxAge: 365 * 24 * 60 * 60, sameSite: 'strict' })
  const chosen = useState<string>('initialTab', () => saved.value)
  const { shownTabs } = useShownTabs()
  const initialTab = computed(() => shownTabs.value.find(kind => kind === chosen.value) ?? shownTabs.value[0]!)

  function setInitialTab (kind: TabKind) {
    chosen.value = kind
    saved.value = kind
  }

  return { initialTab, setInitialTab }
}
