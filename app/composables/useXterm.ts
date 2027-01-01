import type { FitAddon } from '@xterm/addon-fit'
import type { ITerminalOptions, Terminal } from '@xterm/xterm'
import type { ShallowRef } from 'vue'
import '@xterm/xterm/css/xterm.css'

/** The server answers these queries already. A second answer would show up as typed text. */
function ignoreQueries ({ parser }: Terminal) {
  const ignore = () => true
  for (const id of [
    { final: 'c' }, { prefix: '>', final: 'c' }, { prefix: '=', final: 'c' }, { prefix: '>', final: 'q' },
    { final: 'n' }, { prefix: '?', final: 'n' }, { final: 't' }, { prefix: '?', final: 'u' },
    { intermediates: '$', final: 'p' }, { prefix: '?', intermediates: '$', final: 'p' },
  ]) {parser.registerCsiHandler(id, ignore)}
  parser.registerDcsHandler({ intermediates: '$', final: 'q' }, ignore)
  for (const id of [4, 10, 11, 12]) {parser.registerOscHandler(id, ignore)}
}

/** Creates a terminal in the container once it is mounted. It follows the theme and the font size, which needs a new fit. */
export function useXterm (
  container: Readonly<ShallowRef<HTMLElement | null>>, options: ITerminalOptions, fit: () => void, onReady: () => void,
  /** Element around the container that scrolls before the terminal does */
  scroller?: Readonly<ShallowRef<HTMLElement | null>>,
) {
  const theme = useTheme()
  const { fontSize } = useTerminalFontSize()
  let terminal: Terminal | undefined
  let fitAddon: FitAddon | undefined
  let unmounted = false
  let removeSwipeScroll: (() => void) | undefined

  function updateTheme () {
    const { colors, dark } = theme.current.value
    if (!terminal) {return}
    terminal.options.theme = {
      background: String(colors.surface),
      foreground: String(colors['on-surface']),
      cursor: String(colors['on-surface']),
      cursorAccent: String(colors.surface),
      selectionBackground: `${colors.primary}66`,
    }
    // The default colors are made for dark backgrounds.
    terminal.options.minimumContrastRatio = dark ? 1 : 4.5
  }

  onMounted(async () => {
    const [{ Terminal }, { FitAddon }, { Unicode11Addon }] = await Promise.all([
      import('@xterm/xterm'),
      import('@xterm/addon-fit'),
      import('@xterm/addon-unicode11'),
      // The size of the characters is measured once.
      document.fonts.load('14px "Roboto Mono"').catch(() => {}),
    ])
    if (unmounted || !container.value) {return}

    terminal = new Terminal({ fontFamily: '"Roboto Mono", monospace', fontSize: fontSize.value, allowProposedApi: true, ...options })
    fitAddon = new FitAddon()
    terminal.loadAddon(fitAddon)
    // Programs expect emojis to take two columns.
    terminal.loadAddon(new Unicode11Addon())
    terminal.unicode.activeVersion = '11'
    ignoreQueries(terminal)
    terminal.onBell(beep)
    updateTheme()
    terminal.open(container.value)
    removeSwipeScroll = addSwipeScroll(container.value, terminal, scroller?.value ?? undefined)
    // Copies the selection if there is one. Otherwise the shell gets Ctrl+C.
    terminal.attachCustomKeyEventHandler(event => !(event.ctrlKey && event.key === 'c' && terminal?.hasSelection()))
    onReady()
  })
  watch(theme.current, updateTheme)
  watch(fontSize, size => {
    if (!terminal) {return}
    terminal.options.fontSize = size
    fit()
  })
  onBeforeUnmount(() => {
    unmounted = true
    removeSwipeScroll?.()
    terminal?.dispose()
    terminal = undefined
  })

  return {
    terminal: () => terminal,
    /** Size that fills the container, or undefined while it is hidden. */
    fittingSize: () => container.value?.clientWidth ? fitAddon?.proposeDimensions() : undefined,
  }
}
