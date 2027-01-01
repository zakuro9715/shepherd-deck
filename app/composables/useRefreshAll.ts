/** What loads data for the page. Only filled in the browser. */
const loaders = new Set<() => unknown>()

/** Runs `load` whenever everything is refreshed, until the component is gone. */
export function onRefreshAll (load: () => unknown) {
  onMounted(() => loaders.add(load))
  onBeforeUnmount(() => loaders.delete(load))
}

/** Loads everything on the page again at once, such as after the device lost its connection. */
export function useRefreshAll () {
  const refreshing = ref(false)

  async function refreshAll () {
    if (refreshing.value) {return}
    refreshing.value = true
    try {
      // Loaders show their errors themselves. One that hangs must not block the next attempt.
      const timeout = new Promise(resolve => setTimeout(resolve, 10_000))
      await Promise.race([Promise.allSettled([...loaders].map(async load => load())), timeout])
    } finally {
      refreshing.value = false
    }
  }

  return { refreshing, refreshAll }
}
