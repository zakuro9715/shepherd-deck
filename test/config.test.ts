import assert from 'node:assert/strict'
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { ConfigError, normalizeShortcut, parseConfig, readConfig, readConfigText, writeConfigText } from '../server/utils/config.ts'

const EMPTY = { language: undefined, baseFontSize: undefined, agentBar: { position: undefined }, sessionTitle: { position: undefined }, shortcuts: {}, tabs: { default: undefined, initial: undefined, tmuxWithoutAgent: undefined }, terminal: { fontSize: undefined } }

test('normalizeShortcut accepts any order and case', () => {
  for (const [text, expected] of [
    ['Tab', 'Tab'], ['shift + ctrl + tab', 'Ctrl+Shift+Tab'], ['alt+n', 'Alt+N'], ['cmd+Option+up', 'Alt+Meta+ArrowUp'],
    ['Ctrl++', 'Ctrl++'], ['ctrl+space', 'Ctrl+Space'], ['f12', 'F12'], ['Ctrl+Shift+!', 'Ctrl+Shift+!'],
  ] as const) {assert.equal(normalizeShortcut(text), expected)}
  for (const text of ['', 'n', 'Shift+A', 'Space', '+', 'Ctrl+', 'Ctrl', 'Escape', 'Ctrl+Foo', 'Foo+A', 'F25', 'Ctrl+K T']) {
    assert.equal(normalizeShortcut(text), null, text)
  }
})

test('parseConfig reports what it leaves out', () => {
  const problems: string[] = []
  const read = (text: string) => parseConfig(text, problem => problems.push(problem))
  const count = () => problems.splice(0).length

  assert.deepEqual(read('shortcuts:\n  nextTab: ctrl+tab\n  previousTab: shift+ctrl+tab\n  addTab: null\n  nextSession: x\n  previousSession: f8\n  other: Tab\n').shortcuts, { nextTab: 'Ctrl+Tab', previousTab: 'Ctrl+Shift+Tab', addTab: '', previousSession: 'F8' })
  assert.equal(count(), 2)

  assert.deepEqual(read('language: en\nbaseFontSize: 19\nagentBar: {position: top}\nsessionTitle: {position: bottom}\ntabs: {default: [git, screen], initial: git, tmuxWithoutAgent: false}\nterminal: {fontSize: 17}'), {
    language: 'en', baseFontSize: 19, agentBar: { position: 'top' }, sessionTitle: { position: 'bottom' }, shortcuts: {}, tabs: { default: ['git', 'screen'], initial: 'git', tmuxWithoutAgent: false }, terminal: { fontSize: 17 },
  })
  assert.equal(count(), 0)

  for (const text of ['', 'shortcuts:', 'tabs: {default: null}']) {assert.deepEqual(read(text), EMPTY)}
  assert.equal(count(), 0)

  for (const text of [
    'text', 'other: 1', 'language: fr', 'baseFontSize: 9', 'baseFontSize: 33', 'agentBar: {position: left}', 'sessionTitle: {position: 1}', 'shortcuts: [a]', 'tabs: 1', 'tabs: {default: []}', 'tabs: {default: [x]}', 'tabs: {default: [git, git]}', 'tabs: {default: git}', 'tabs: {initial: x}',
    'tabs: {tmuxWithoutAgent: 1}', 'terminal: {fontSize: 5}', 'terminal: {fontSize: "14"}', 'terminal: {fontSize: 14.5}', 'terminal: {size: 14}',
  ]) {
    assert.deepEqual(read(text), EMPTY, text)
    assert.equal(count(), 1, text)
  }
})

test('readConfig survives missing and broken files', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'config-test-'))
  const before = process.env.XDG_CONFIG_HOME
  const warn = t.mock.method(console, 'warn', () => {})
  process.env.XDG_CONFIG_HOME = directory
  try {
    assert.deepEqual(await readConfig(), EMPTY)
    assert.equal(warn.mock.callCount(), 0)
    mkdirSync(join(directory, 'shepherd-deck'))
    const file = join(directory, 'shepherd-deck/config.yaml')
    writeFileSync(file, 'shortcuts: {addTab: alt+t}')
    assert.deepEqual((await readConfig()).shortcuts, { addTab: 'Alt+T' })
    writeFileSync(file, 'shortcuts: {')
    assert.deepEqual(await readConfig(), EMPTY)
    assert.equal(warn.mock.callCount(), 1)
  } finally {
    if (before === undefined) {delete process.env.XDG_CONFIG_HOME} else {process.env.XDG_CONFIG_HOME = before}
    rmSync(directory, { recursive: true, force: true })
  }
})

test('writeConfigText only saves valid text over the text that was loaded', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'config-test-'))
  const before = process.env.XDG_CONFIG_HOME
  process.env.XDG_CONFIG_HOME = directory
  const file = join(directory, 'shepherd-deck/config.yaml')
  const fails = (text: unknown, previous: unknown, reason: string) => assert.rejects(
    writeConfigText(text, previous), error => error instanceof ConfigError && error.failure.reason === reason,
  )
  try {
    assert.deepEqual(await readConfigText(), { path: file, text: '' })
    const text = '# comment\nterminal: {fontSize: 17}\n'
    assert.equal((await writeConfigText(text, '')).terminal.fontSize, 17)
    assert.deepEqual(await readConfigText(), { path: file, text })

    await fails('', '', 'changed')
    for (const invalid of ['terminal: {', 'terminal: {fontSize: 1}', 'other: 1', undefined]) {await fails(invalid, text, 'invalid')}
    await fails('', undefined, 'invalid')
    assert.equal(readFileSync(file, 'utf8'), text)

    const target = join(directory, 'target.yaml')
    writeFileSync(target, '')
    rmSync(file)
    symlinkSync(target, file)
    await writeConfigText(text, '')
    assert.ok(lstatSync(file).isSymbolicLink())
    assert.equal(readFileSync(target, 'utf8'), text)

    rmSync(file)
    mkdirSync(file)
    await fails(text, '', 'failed')
  } finally {
    if (before === undefined) {delete process.env.XDG_CONFIG_HOME} else {process.env.XDG_CONFIG_HOME = before}
    rmSync(directory, { recursive: true, force: true })
  }
})
