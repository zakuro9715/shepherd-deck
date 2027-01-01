const ADDED_KEY = 'sessionTabs'
const ORDER_KEY = 'sessionTabOrder'
const MAX_SESSIONS = 50

/** Ids of tabs, by session */
type SavedTabs = Record<string, string[]>

function load (storageKey: string): SavedTabs {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) ?? '{}')
    return Object.fromEntries(Object.entries(value).map(([key, ids]) =>
      [key, Array.isArray(ids) ? ids.filter(id => parseTab(id)) : []]))
  } catch {
    return {}
  }
}

function save (storageKey: string, key: string, ids: string[]) {
  const { [key]: _, ...others } = load(storageKey)
  const entries = Object.entries(others)
  if (ids.length > 0) {entries.push([key, ids])}
  try {
    // The sessions that changed last are at the end.
    localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(entries.slice(-MAX_SESSIONS))))
  } catch {
    // The tabs still work until the page is left.
  }
}

/**
 * The tabs of a session. Added ones are remembered, as their shells keep running on the server. `needed` are there even
 * if the settings hide them. `only` replaces the tabs of the settings. The order is that of the settings until a tab is moved.
 */
export function useSessionTabs (sessionKey: () => string, needed: TabKind[] = [], only?: TabKind[]) {
  const { shownTabs: defaultTabs } = useShownTabs()
  const shownTabs = computed(() => only ?? defaultTabs.value)
  const added = ref<string[]>(needed)
  const order = ref<string[]>([])
  // The server does not know them.
  onMounted(() => {
    added.value = [...new Set([...load(ADDED_KEY)[sessionKey()] ?? [], ...needed])]
    order.value = load(ORDER_KEY)[sessionKey()] ?? []
  })

  const tabs = computed(() => orderTabs([...shownTabs.value, ...added.value], order.value).map(id => parseTab(id)!))

  function update (ids: string[]) {
    added.value = ids
    save(ADDED_KEY, sessionKey(), ids)
  }

  function updateOrder (ids: string[]) {
    order.value = ids
    save(ORDER_KEY, sessionKey(), ids)
  }

  const has = (id: string) => tabs.value.some(tab => tab.id === id)

  /** Adds the first tab of a kind, unless it is there. */
  function show (kind: TabKind) {
    if (!has(kind)) {update([...added.value, kind])}
  }

  return {
    tabs,
    show,
    /** Whether the tab is not one that every session has. */
    isAdded: ({ id }: SessionTab) => !(shownTabs.value as string[]).includes(id),
    /** Returns the id of the new tab. */
    add (kind: TabKind, agent?: string): string {
      if (!agent && !has(kind)) {
        show(kind)
        return kind
      }
      const id = newTabId(added.value, kind, agent)
      update([...added.value, id])
      return id
    },
    remove (id: string) {
      update(added.value.filter(other => other !== id))
      // Another tab can get the same id later.
      if (order.value.includes(id)) {updateOrder(order.value.filter(other => other !== id))}
    },
    /** Moves a tab to a place among the others. */
    reorder (id: string, index: number) {
      const ids = tabs.value.map(tab => tab.id)
      if (ids.includes(id) && ids.indexOf(id) !== index) {updateOrder(ids.filter(other => other !== id).toSpliced(index, 0, id))}
    },
    /** Keeps the tabs when the session continues under another key. */
    move (key: string) {
      for (const [storageKey, ids] of [[ADDED_KEY, added.value], [ORDER_KEY, order.value]] as const) {
        save(storageKey, key, ids)
        save(storageKey, sessionKey(), [])
      }
    },
  }
}
