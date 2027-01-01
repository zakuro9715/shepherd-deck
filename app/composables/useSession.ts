/** Polls a session. Entries that did not change stay the same objects, so that they are not rendered again. */
export function useSession (key: () => string) {
  let last: { version: string, response: SessionResponse } | undefined

  return usePolling(async () => {
    const known = last
    const changes = await $fetch<SessionChanges>(agentUrl(key()), { query: { version: known?.version } })
    const response = applySessionChanges(known?.response, changes)
    last = { version: changes.version, response }
    return response
  })
}
