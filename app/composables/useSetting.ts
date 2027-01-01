/** A setting that is kept in the browser, unless the configuration file sets it. */
export function useSetting<T> (name: string, defaultValue: T, configured: (config: ConfigFile) => T | undefined) {
  // A cookie, so that the server already renders the page with it.
  const saved = useCookie<T>(name, { default: () => defaultValue, maxAge: 365 * 24 * 60 * 60, sameSite: 'strict' })
  const chosen = useState<T>(name, () => saved.value)
  const config = useConfigFile()
  /** Whether the configuration file sets it, so that it cannot be changed here */
  const isConfigured = computed(() => configured(config.value) !== undefined)
  const value = computed<T>(() => configured(config.value) ?? chosen.value)

  function set (next: T) {
    chosen.value = next
    saved.value = next
  }

  return { value, isConfigured, set }
}
