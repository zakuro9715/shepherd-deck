interface StartOptions {
  kind: AgentKind
  cwd: string
  /** New branch to start in a new worktree */
  worktree?: string
  /** Path of the worktree, which can have the placeholders of `WORKTREE_LOCATIONS` */
  location?: string
  /** Session to continue */
  resume?: string
  /** Ends the process that has the session open */
  takeover?: boolean
}

/** Starts agents in a terminal of the dashboard. */
export function useStartAgent () {
  /** Agents whose screen matters more than their conversation, which is still empty */
  const started = useState<string[]>('startedAgents', () => [])
  const starting = ref(false)
  const failure = ref<StartFailure | null>(null)
  /** What Git printed, if that is why the agent did not start */
  const failureDetail = ref<string | null>(null)
  const { refresh } = useAgents()

  /** Returns the key of the agent, or null when it did not start. */
  async function start (options: StartOptions): Promise<string | null> {
    if (starting.value) {return null}
    starting.value = true
    failure.value = null
    failureDetail.value = null
    try {
      const { kind, id } = await $fetch<{ kind: AgentKind, id: string }>('/api/agents', { method: 'POST', body: options })
      const key = `${kind}:${id}`
      started.value = [...started.value, key]
      await refresh()
      return key
    } catch (error) {
      const data = (error as { data?: { data?: { reason?: StartFailure, detail?: string } } }).data?.data
      failure.value = data?.reason ?? 'failed'
      failureDetail.value = data?.detail ?? null
      return null
    } finally {
      starting.value = false
    }
  }

  return { started, starting, failure, failureDetail, start }
}
