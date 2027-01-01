export const TERMINAL_FONT_SIZES = [10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24]
const DEFAULT_SIZE = 14

/** Size of the text in all terminals, in pixels. */
export function useTerminalFontSize () {
  const saved = useCookie<number>('terminalFontSize', { default: () => DEFAULT_SIZE, maxAge: 365 * 24 * 60 * 60, sameSite: 'strict' })
  const fontSize = useState('terminalFontSize', () => TERMINAL_FONT_SIZES.includes(saved.value) ? saved.value : DEFAULT_SIZE)

  function setFontSize (value: number) {
    fontSize.value = value
    saved.value = value
  }

  return { fontSize, setFontSize }
}
