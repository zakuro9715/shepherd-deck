import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shellEnvironment } from '../server/utils/shell.ts'

test('shellEnvironment leaves out the variables of this server', () => {
  assert.deepEqual(
    shellEnvironment({ HOME: '/h', PATH: '/p/node_modules/.bin:/usr/bin', NODE_ENV: 'production', PORT: '1', npm_command: 'x' }, '/p'),
    { HOME: '/h', PATH: '/usr/bin' },
  )
})
