/** Shortcuts from the configuration file, which the server fills in. */
export const useConfiguredShortcuts = () => useState<ConfiguredShortcuts>('configuredShortcuts', () => ({}))
