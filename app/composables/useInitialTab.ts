/** The tab that sessions open with. */
export function useInitialTab () {
  // A cookie, so that the server already renders the right tab.
  const saved = useCookie<string>('initialTab', { default: () => TAB_KINDS[0], maxAge: 365 * 24 * 60 * 60, sameSite: 'strict' })
  const initialTab = useState<TabKind>('initialTab', () => TAB_KINDS.find(kind => kind === saved.value) ?? TAB_KINDS[0])

  function setInitialTab (kind: TabKind) {
    initialTab.value = kind
    saved.value = kind
  }

  return { initialTab, setInitialTab }
}
