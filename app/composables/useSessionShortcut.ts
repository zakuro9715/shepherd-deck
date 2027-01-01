const defaults = {
  sessionTabShortcut: 'Tab',
  addTabShortcut: 'Alt+N',
  nextSessionShortcut: 'Ctrl+Tab',
}

export function useSessionShortcut (name: keyof typeof defaults) {
  const defaultShortcut = defaults[name]
  const saved = useCookie(name, { default: () => defaultShortcut, maxAge: 365 * 24 * 60 * 60, sameSite: 'strict' })
  const shortcut = useState(name, () => saved.value)

  function setShortcut (value: string) {
    shortcut.value = value
    saved.value = value
  }

  return { shortcut, setShortcut, defaultShortcut }
}
