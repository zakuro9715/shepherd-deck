const defaults = {
  sessionTabShortcut: 'Tab',
  addTabShortcut: 'Alt+N',
  nextSessionShortcut: 'Ctrl+Tab',
}

const ACTIONS: Record<keyof typeof defaults, ShortcutAction> = {
  sessionTabShortcut: 'nextTab',
  addTabShortcut: 'addTab',
  nextSessionShortcut: 'nextSession',
}

export function useSessionShortcut (name: keyof typeof defaults) {
  const defaultShortcut = defaults[name]
  const saved = useCookie(name, { default: () => defaultShortcut, maxAge: 365 * 24 * 60 * 60, sameSite: 'strict' })
  const chosen = useState(name, () => saved.value)
  const configured = useConfiguredShortcuts()
  /** Whether the configuration file sets the shortcut, which then cannot be changed here */
  const isConfigured = computed(() => configured.value[ACTIONS[name]] !== undefined)
  const shortcut = computed(() => configured.value[ACTIONS[name]] ?? chosen.value)

  function setShortcut (value: string) {
    chosen.value = value
    saved.value = value
  }

  return { shortcut, isConfigured, setShortcut, defaultShortcut }
}
