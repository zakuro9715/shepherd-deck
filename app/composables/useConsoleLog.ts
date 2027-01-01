export const CONSOLE_LEVELS = ['debug', 'log', 'info', 'warn', 'error'] as const
export type ConsoleLevel = typeof CONSOLE_LEVELS[number]

interface ConsoleEntry {
  id: number
  level: ConsoleLevel
  time: number
  text: string
}

const MAX_ENTRIES = 500

// Only the browser fills it, so it is not shared between requests.
const entries = shallowRef<ConsoleEntry[]>([])
let lastId = 0

/** What the page wrote to the console, for browsers that do not show it. */
export function useConsoleLog () {
  return {
    entries: readonly(entries),
    add: (level: ConsoleLevel, values: unknown[]) => {
      entries.value = [...entries.value.slice(1 - MAX_ENTRIES), { id: ++lastId, level, time: Date.now(), text: consoleText(values) }]
    },
    clear: () => {
      entries.value = []
    },
  }
}
