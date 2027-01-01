import type { EndError} from '../server/utils/agents/index.ts';
import assert from 'node:assert/strict'
import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { closeHostedAgents, hostedAgents } from '../server/utils/agentHost.ts'
import { endAgent, findAgent, findAgentScreen, readAgentSession, startAgent } from '../server/utils/agents/index.ts'

test('a session can be only a shell', async () => {
  const directory = await realpath(await mkdtemp(join(tmpdir(), 'agents-dashboard-')))
  const { SHELL } = process.env
  process.env.SHELL = '/bin/bash'
  try {
    const { kind, id } = await startAgent({ kind: 'shell', cwd: directory })
    assert.equal(kind, 'shell')
    const until = async (status: string) => {
      for (let i = 0; i < 100 && (await findAgent(kind, id))?.status !== status; i++) {await sleep(50)}
      assert.equal((await findAgent(kind, id))?.status, status)
    }
    await until('idle')
    assert.equal((await findAgent(kind, id))?.cwd, directory)
    assert.deepEqual((await readAgentSession(kind, id))?.entries, [])
    assert.ok('terminal' in (await findAgentScreen((await findAgent(kind, id))!))!)

    // A running program must not end without a question.
    hostedAgents('shell')[0]!.terminal.write('sleep 60\r')
    await until('busy')
    await assert.rejects(endAgent(kind, id, false), (error: EndError) => error.reason === 'not-idle')
    hostedAgents('shell')[0]!.terminal.write('\u0003')
    await until('idle')
    await endAgent(kind, id, false)
    for (let i = 0; i < 100 && await findAgent(kind, id); i++) {await sleep(50)}
    assert.equal(await findAgent(kind, id), undefined)
  } finally {
    process.env.SHELL = SHELL
    closeHostedAgents()
    await rm(directory, { recursive: true })
  }
})
