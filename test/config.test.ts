import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { normalizeShortcut, parseShortcuts, readShortcuts } from '../server/utils/config.ts'

test('normalizeShortcut accepts any order and case', () => {
  for (const [text, expected] of [
    ['Tab', 'Tab'], ['shift + ctrl + tab', 'Ctrl+Shift+Tab'], ['alt+n', 'Alt+N'], ['cmd+Option+up', 'Alt+Meta+ArrowUp'],
    ['Ctrl++', 'Ctrl++'], ['ctrl+space', 'Ctrl+Space'], ['f12', 'F12'], ['Ctrl+Shift+!', 'Ctrl+Shift+!'],
  ] as const) {assert.equal(normalizeShortcut(text), expected)}
  for (const text of ['', 'n', 'Shift+A', 'Space', '+', 'Ctrl+', 'Ctrl', 'Escape', 'Ctrl+Foo', 'Foo+A', 'F25', 'Ctrl+K T']) {
    assert.equal(normalizeShortcut(text), null, text)
  }
})

test('parseShortcuts reports what it leaves out', () => {
  const problems: string[] = []
  const read = (text: string) => parseShortcuts(text, problem => problems.push(problem))
  assert.deepEqual(read('shortcuts:\n  nextTab: ctrl+tab\n  addTab: null\n  nextSession: x\n  other: Tab\n'), { nextTab: 'Ctrl+Tab', addTab: '' })
  assert.equal(problems.length, 2)
  for (const text of ['', 'other: 1', 'shortcuts:', 'text']) {assert.deepEqual(read(text), {})}
  assert.equal(problems.length, 2)
  assert.deepEqual(read('shortcuts: [a]'), {})
  assert.equal(problems.length, 3)
})

test('readShortcuts survives missing and broken files', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'config-test-'))
  const before = process.env.XDG_CONFIG_HOME
  const warn = t.mock.method(console, 'warn', () => {})
  process.env.XDG_CONFIG_HOME = directory
  try {
    assert.deepEqual(await readShortcuts(), {})
    assert.equal(warn.mock.callCount(), 0)
    mkdirSync(join(directory, 'shepherd-deck'))
    const file = join(directory, 'shepherd-deck/config.yaml')
    writeFileSync(file, 'shortcuts: {addTab: alt+t}')
    assert.deepEqual(await readShortcuts(), { addTab: 'Alt+T' })
    writeFileSync(file, 'shortcuts: {')
    assert.deepEqual(await readShortcuts(), {})
    assert.equal(warn.mock.callCount(), 1)
  } finally {
    if (before === undefined) {delete process.env.XDG_CONFIG_HOME} else {process.env.XDG_CONFIG_HOME = before}
    rmSync(directory, { recursive: true, force: true })
  }
})
