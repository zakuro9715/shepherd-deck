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
  const { value: shortcut, isConfigured, set: setShortcut } = useSetting(name, defaultShortcut, config => config.shortcuts[ACTIONS[name]])

  return { shortcut, isConfigured, setShortcut, defaultShortcut }
}
