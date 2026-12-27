export function sessionShortcutKey (event: KeyboardEvent) {
  const { key, ctrlKey, altKey, shiftKey, metaKey } = event
  if (event.isComposing || event.getModifierState('AltGraph')) {return}
  if (['Alt', 'AltGraph', 'Control', 'Escape', 'Meta', 'Shift', 'Dead', 'Unidentified'].includes(key)) {return}

  const printable = Array.from(key).length === 1
  if (printable && !ctrlKey && !altKey && !metaKey) {return}

  return [
    ctrlKey ? 'Ctrl' : '',
    altKey ? 'Alt' : '',
    shiftKey ? 'Shift' : '',
    metaKey ? 'Meta' : '',
    key === ' ' ? 'Space' : (printable ? key.toUpperCase() : key),
  ].filter(Boolean).join('+')
}
