export const SHORTCUT_ACTIONS = ['nextTab', 'addTab', 'nextSession'] as const
export type ShortcutAction = typeof SHORTCUT_ACTIONS[number]

/** Shortcuts from the configuration file. Empty ones are disabled. */
export type ConfiguredShortcuts = Partial<Record<ShortcutAction, string>>
