/** Records the console from the start of the app, as the button that shows it comes later. */
export default defineNuxtPlugin({
  enforce: 'pre',
  setup () {
    const { add } = useConsoleLog()
    for (const level of CONSOLE_LEVELS) {
      const original = console[level]
      console[level] = (...values: unknown[]) => {
        original.apply(console, values)
        add(level, values)
      }
    }
    // The browser reports these in its console by itself.
    window.addEventListener('error', event => add('error', [event.error ?? event.message]))
    window.addEventListener('unhandledrejection', event => add('error', ['Unhandled rejection:', event.reason]))
  },
})
