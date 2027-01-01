const defaults = {
  sessionTabShortcut: 'Tab',
  // Not Shift+Tab, which switches modes in the terminals of agents.
  previousTabShortcut: 'Alt+Shift+P',
  addTabShortcut: 'Alt+N',
  nextSessionShortcut: 'Ctrl+Tab',
  previousSessionShortcut: 'Ctrl+Shift+Tab',
}

const ACTIONS: Record<keyof typeof defaults, ShortcutAction> = {
  sessionTabShortcut: 'nextTab',
  previousTabShortcut: 'previousTab',
  addTabShortcut: 'addTab',
  nextSessionShortcut: 'nextSession',
  previousSessionShortcut: 'previousSession',
}

export function useSessionShortcut (name: keyof typeof defaults) {
  const defaultShortcut = defaults[name]
  const { value: shortcut, isConfigured, set: setShortcut } = useSetting(name, defaultShortcut, config => config.shortcuts[ACTIONS[name]])

  return { shortcut, isConfigured, setShortcut, defaultShortcut }
}
