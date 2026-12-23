import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  createChatGateway,
} from '../examples/research-workbench/src/gateway.mjs'
import { question } from './material.mjs'
import { advise } from './advisor.mjs'
import { makeProposer } from './proposal.mjs'

test('原定 14:00 又被提议，未进入第二次场地核算', async () => {
  const file = new URL('./live.json', import.meta.url)
  const turns = JSON.parse(readFileSync(file, 'utf8'))
  const gateway = createChatGateway({
    baseUrl: 'http://127.0.0.1:11434/v1',
    model: 'qwen3:1.7b',
    stream: false,
    async fetchImpl(url, options) {
      assert.equal(url.pathname, '/v1/chat/completions')
      const turn = turns.shift()
      assert.deepEqual(JSON.parse(options.body), turn.request)
      return Response.json(turn.response)
    },
  })
  const propose = makeProposer(gateway, question)
  const result = await advise(question, propose)
  assert.equal(turns.length, 0)
  assert.equal(result.original.status, 'conflict')
  assert.equal(result.reason, '提议重复')
  assert.deepEqual(result.attempts, [])
  assert.equal(result.original.availability, '未查询预约')
})
