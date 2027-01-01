import type { ConfiguredShortcuts } from '../../shared/types/config.ts'
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { parse } from 'yaml'
import { SHORTCUT_ACTIONS } from '../../shared/types/config.ts'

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

/** Reads the shortcuts from the text of the configuration file. Invalid ones are left out and reported. */
export function parseShortcuts (text: string, report: (problem: string) => void): ConfiguredShortcuts {
  const shortcuts: unknown = parse(text)?.shortcuts
  if (shortcuts === undefined || shortcuts === null) {return {}}
  if (typeof shortcuts !== 'object' || Array.isArray(shortcuts)) {
    report('shortcuts must be a mapping')
    return {}
  }
  const result: ConfiguredShortcuts = {}
  for (const [name, value] of Object.entries(shortcuts)) {
    const action = SHORTCUT_ACTIONS.find(action => action === name)
    const disabled = [null, false, ''].includes(value as null)
    const shortcut = disabled ? '' : (typeof value === 'string' ? normalizeShortcut(value) : null)
    if (!action) {
      report(`unknown shortcut ${name}`)
    } else if (shortcut === null) {
      report(`invalid key for ${name}: ${JSON.stringify(value)}`)
    } else {
      result[action] = shortcut
    }
  }
  return result
}

const configPath = () => join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'shepherd-deck/config.yaml')

/** Reads the configuration again each time, so that reloading the page is enough to apply changes. */
export async function readShortcuts (): Promise<ConfiguredShortcuts> {
  const path = configPath()
  const report = (problem: string) => console.warn(`${path}: ${problem}`)
  try {
    return parseShortcuts(await readFile(path, 'utf8'), report)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {report((error as Error).message)}
    return {}
  }
}
