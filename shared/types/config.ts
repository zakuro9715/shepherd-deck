export const SHORTCUT_ACTIONS = ['nextTab', 'addTab', 'nextSession'] as const
export type ShortcutAction = typeof SHORTCUT_ACTIONS[number]

export const TAB_KINDS = ['conversation', 'screen', 'terminal', 'tmux', 'git'] as const
export type TabKind = typeof TAB_KINDS[number]

/** Settings from the configuration file. Those that it does not set are missing. */
export interface ConfigFile {
  /** Empty ones are disabled. */
  shortcuts: Partial<Record<ShortcutAction, string>>
  tabs: {
    /** The tabs that every session has from the start, at least one */
    default?: TabKind[]
    initial?: TabKind
    tmuxWithoutAgent?: boolean
  }
  terminal: {
    /** In pixels */
    fontSize?: number
  }
}
