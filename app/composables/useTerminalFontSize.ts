export const TERMINAL_FONT_SIZES = [10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24]
const DEFAULT_SIZE = 14

/** Size of the text in all terminals, in pixels. */
export function useTerminalFontSize () {
  const { value, isConfigured, set: setFontSize } = useSetting('terminalFontSize', DEFAULT_SIZE, config => config.terminal.fontSize)
  // The configuration file is checked already and allows more sizes.
  const fontSize = computed(() => isConfigured.value || TERMINAL_FONT_SIZES.includes(value.value) ? value.value : DEFAULT_SIZE)

  return { fontSize, isConfigured, setFontSize }
}
