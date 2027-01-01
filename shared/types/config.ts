export const SHORTCUT_ACTIONS = ['nextTab', 'previousTab', 'addTab', 'nextSession', 'previousSession'] as const
export type ShortcutAction = typeof SHORTCUT_ACTIONS[number]

export const TAB_KINDS = ['conversation', 'screen', 'terminal', 'tmux', 'git', 'pr'] as const
export type TabKind = typeof TAB_KINDS[number]

export const LANGUAGES = ['ja', 'en'] as const
export type Language = typeof LANGUAGES[number]

export const BAR_POSITIONS = ['top', 'bottom'] as const
export type BarPosition = typeof BAR_POSITIONS[number]

/** Settings from the configuration file. Those that it does not set are missing. */
export interface ConfigFile {
  language?: Language
  /** In pixels */
  baseFontSize?: number
  agentBar: {
    position?: BarPosition
  }
  sessionTitle: {
    position?: BarPosition
  }
  /** Empty ones are disabled. */
  shortcuts: Partial<Record<ShortcutAction, string>>
  tabs: {
    /** The tabs that every session has from the start, in this order, at least one */
    default?: TabKind[]
    initial?: TabKind
    tmuxWithoutAgent?: boolean
  }
  terminal: {
    /** In pixels */
    fontSize?: number
  }
}

/** The configuration file as it is edited */
export interface ConfigText {
  path: string
  text: string
}

export interface ConfigFailure {
  /** `changed` means that something else wrote the file after it was loaded. */
  reason: 'invalid' | 'changed' | 'failed'
  problems: string[]
}
