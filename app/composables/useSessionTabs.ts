const STORAGE_KEY = 'sessionTabs'
const MAX_SESSIONS = 50

/** Ids of the added tabs, by session */
type AddedTabs = Record<string, string[]>

function load (): AddedTabs {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    return Object.fromEntries(Object.entries(value).map(([key, ids]) =>
      [key, Array.isArray(ids) ? ids.filter(id => (parseTab(id)?.number ?? 1) > 1) : []]))
  } catch {
    return {}
  }
}

function save (key: string, ids: string[]) {
  const { [key]: _, ...others } = load()
  const entries = Object.entries(others)
  if (ids.length > 0) {entries.push([key, ids])}
  try {
    // The sessions that changed last are at the end.
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(entries.slice(-MAX_SESSIONS))))
  } catch {
    // The tabs still work until the page is left.
  }
}

/** The tabs of a session. Added ones are remembered, as their shells keep running on the server. */
export function useSessionTabs (sessionKey: () => string) {
  const added = ref<string[]>([])
  // The server does not know them.
  onMounted(() => {
    added.value = load()[sessionKey()] ?? []
  })

  const tabs = computed(() => [...TAB_KINDS, ...added.value].map(id => parseTab(id)!))

  function update (ids: string[]) {
    added.value = ids
    save(sessionKey(), ids)
  }

  return {
    tabs,
    /** Returns the id of the new tab. */
    add (kind: TabKind, agent?: string): string {
      const id = newTabId(added.value, kind, agent)
      update([...added.value, id])
      return id
    },
    remove: (id: string) => update(added.value.filter(other => other !== id)),
    /** Keeps the tabs when the session continues under another key. */
    move (key: string) {
      save(key, added.value)
      save(sessionKey(), [])
    },
  }
}
