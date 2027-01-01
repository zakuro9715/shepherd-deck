import assert from 'node:assert/strict'
import { test } from 'node:test'
import { consoleText } from '../app/utils/consoleText.ts'

test('consoleText shows values like a console', () => {
  assert.equal(consoleText(['a', 1, null, undefined, { b: ['c'] }]), 'a 1 null undefined {b: ["c"]}')
  assert.equal(consoleText(['%cNuxt%c %s took %d ms, 100%%', 'color: red', '', 'build', 5, 'more']), 'Nuxt build took 5 ms, 100% more')
  assert.equal(consoleText(['100%d']), '100%d')
  assert.match(consoleText(['Failed:', new TypeError('no')]), /^Failed: TypeError: no\n/)
})

test('consoleText copes with circular, huge and broken values', () => {
  const circular: Record<string, unknown> = {}
  circular.self = circular
  assert.equal(consoleText([circular]), '{self: {self: {self: {…}}}}')
  assert.equal(consoleText(['x'.repeat(10_000)]).length, 5001)
  assert.equal(consoleText([{ get broken () { throw new Error('no') } }]), '[object Object]')
})
