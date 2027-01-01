import type { BarPosition, ConfigFailure, ConfigFile, ConfigText, Language, TabKind } from '../../shared/types/config.ts'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { parse } from 'yaml'
import { BAR_POSITIONS, LANGUAGES, SHORTCUT_ACTIONS, TAB_KINDS } from '../../shared/types/config.ts'

const MODIFIERS = ['Ctrl', 'Alt', 'Shift', 'Meta']
const MODIFIER_ALIASES: Record<string, string> = { control: 'Ctrl', option: 'Alt', cmd: 'Meta', command: 'Meta', super: 'Meta' }
const NAMED_KEYS = [
  'Tab', 'Enter', 'Space', 'Backspace', 'Delete', 'Insert', 'Home', 'End', 'PageUp', 'PageDown',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ContextMenu',
  ...Array.from({ length: 24 }, (_, index) => `F${index + 1}`),
]
const KEY_ALIASES: Record<string, string> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }

function findName (names: string[], aliases: Record<string, string>, name: string): string | undefined {
  return names.find(known => known.toLowerCase() === name.toLowerCase()) ?? aliases[name.toLowerCase()]
}

/** Brings a shortcut into the form that the page compares keys with. Returns null if it can never match. */
export function normalizeShortcut (text: string): string | null {
  // The key can be a plus itself.
  const [, prefix = '', name = ''] = text.replace(/\s/g, '').match(/^(.*\+)?(\+|[^+]+)$/) ?? []
  const modifiers = prefix.split('+').slice(0, -1).map(modifier => findName(MODIFIERS, MODIFIER_ALIASES, modifier))
  const printable = Array.from(name).length === 1
  const key = printable ? name.toUpperCase() : findName(NAMED_KEYS, KEY_ALIASES, name)
  if (!key || modifiers.includes(undefined)) {return null}
  // These would get in the way of typing.
  if ((printable || key === 'Space') && !modifiers.some(modifier => modifier !== 'Shift')) {return null}
  return [...MODIFIERS.filter(modifier => modifiers.includes(modifier)), key].join('+')
}

type Report = (problem: string) => void

/** Returns the entries of a mapping that are known. Others are reported. */
function readMapping<K extends string> (value: unknown, keys: readonly K[], name: string, report: Report): Partial<Record<K, unknown>> {
  if (value === undefined || value === null) {return {}}
  if (typeof value !== 'object' || Array.isArray(value)) {
    report(`${name} must be a mapping`)
    return {}
  }
  const entries = Object.entries(value).filter(([key]) => {
    const known = (keys as readonly string[]).includes(key)
    if (!known) {report(`unknown setting ${key} in ${name}`)}
    return known
  })
  return Object.fromEntries(entries) as Partial<Record<K, unknown>>
}

function readShortcuts (value: unknown, report: Report): ConfigFile['shortcuts'] {
  const shortcuts = readMapping(value, SHORTCUT_ACTIONS, 'shortcuts', report)
  const result: ConfigFile['shortcuts'] = {}
  for (const action of SHORTCUT_ACTIONS) {
    const value = shortcuts[action]
    if (value === undefined) {continue}
    const disabled = [null, false, ''].includes(value as null)
    const shortcut = disabled ? '' : (typeof value === 'string' ? normalizeShortcut(value) : null)
    if (shortcut === null) {
      report(`invalid key for ${action}: ${JSON.stringify(value)}`)
    } else {
      result[action] = shortcut
    }
  }
  return result
}

const isTabKind = (value: unknown): value is TabKind => (TAB_KINDS as readonly unknown[]).includes(value)
const isLanguage = (value: unknown): value is Language => (LANGUAGES as readonly unknown[]).includes(value)
const isPosition = (value: unknown): value is BarPosition => (BAR_POSITIONS as readonly unknown[]).includes(value)
const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean'
/** Larger ones would leave no room for the settings themselves. */
const isBaseFontSize = (value: unknown): value is number => Number.isInteger(value) && Number(value) >= 10 && Number(value) <= 32
const isFontSize = (value: unknown): value is number => Number.isInteger(value) && Number(value) >= 6 && Number(value) <= 72

function isTabKinds (value: unknown): value is TabKind[] {
  return Array.isArray(value) && value.length > 0 && value.every(kind => isTabKind(kind)) && new Set(value).size === value.length
}

/** Reads the text of the configuration file. Invalid settings are left out and reported. */
export function parseConfig (text: string, report: Report): ConfigFile {
  const config = readMapping(parse(text), ['language', 'baseFontSize', 'agentBar', 'sessionTitle', 'shortcuts', 'tabs', 'terminal'], 'the configuration', report)
  const agentBar = readMapping(config.agentBar, ['position'], 'agentBar', report)
  const sessionTitle = readMapping(config.sessionTitle, ['position'], 'sessionTitle', report)
  const tabs = readMapping(config.tabs, ['default', 'initial', 'tmuxWithoutAgent'], 'tabs', report)
  const terminal = readMapping(config.terminal, ['fontSize'], 'terminal', report)

  function check<T> (name: string, value: unknown, isValid: (value: unknown) => value is T): T | undefined {
    if (value === undefined || value === null) {return undefined}
    if (isValid(value)) {return value}
    report(`invalid value for ${name}: ${JSON.stringify(value)}`)
  }

  return {
    language: check('language', config.language, isLanguage),
    baseFontSize: check('baseFontSize', config.baseFontSize, isBaseFontSize),
    agentBar: { position: check('agentBar.position', agentBar.position, isPosition) },
    sessionTitle: { position: check('sessionTitle.position', sessionTitle.position, isPosition) },
    shortcuts: readShortcuts(config.shortcuts, report),
    tabs: {
      default: check('tabs.default', tabs.default, isTabKinds),
      initial: check('tabs.initial', tabs.initial, isTabKind),
      tmuxWithoutAgent: check('tabs.tmuxWithoutAgent', tabs.tmuxWithoutAgent, isBoolean),
    },
    terminal: { fontSize: check('terminal.fontSize', terminal.fontSize, isFontSize) },
  }
}

const configPath = () => join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'shepherd-deck/config.yaml')

/** The text of the configuration file, which is empty if there is none. */
export async function readConfigText (): Promise<ConfigText> {
  const path = configPath()
  try {
    return { path, text: await readFile(path, 'utf8') }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {throw error}
    return { path, text: '' }
  }
}

/** Reads the configuration again each time, so that reloading the page is enough to apply changes. */
export async function readConfig (): Promise<ConfigFile> {
  const report = (problem: string) => console.warn(`${configPath()}: ${problem}`)
  try {
    return parseConfig((await readConfigText()).text, report)
  } catch (error) {
    report((error as Error).message)
    return parseConfig('', report)
  }
}

export class ConfigError extends Error {
  readonly failure: ConfigFailure

  constructor (failure: ConfigFailure) {
    super(failure.reason)
    this.failure = failure
  }
}

/** Replaces the configuration file, unless the text has problems or the file is not as it was when it was loaded. */
export async function writeConfigText (text: unknown, previous: unknown): Promise<ConfigFile> {
  if (typeof text !== 'string' || typeof previous !== 'string') {throw new ConfigError({ reason: 'invalid', problems: [] })}
  const problems: string[] = []
  let config: ConfigFile | undefined
  try {
    config = parseConfig(text, problem => problems.push(problem))
  } catch (error) {
    problems.push((error as Error).message)
  }
  if (!config || problems.length > 0) {throw new ConfigError({ reason: 'invalid', problems })}

  try {
    const current = await readConfigText()
    if (current.text !== previous) {throw new ConfigError({ reason: 'changed', problems: [] })}
    await mkdir(dirname(current.path), { recursive: true })
    // Written in place, as the file can be a link.
    await writeFile(current.path, text)
  } catch (error) {
    if (error instanceof ConfigError) {throw error}
    throw new ConfigError({ reason: 'failed', problems: [(error as Error).message] })
  }
  return config
}
