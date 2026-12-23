import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advise } from './advisor.mjs'
import { question as request } from './material.mjs'
import { makeProposer } from './proposal.mjs'
const call = {
  name: 'suggest_start',
  id: 'demo',
  args: { start: '14:15' },
}
const check = (response) =>
  advise(
    request,
    makeProposer(
      {
        async next() {
          return response
        },
      },
      request
    )
  )
test('未收全、改工具名、一次给两份建议', async () => {
  await assert.rejects(
    check({ complete: false, calls: [call] }),
    /未收全/
  )
  await assert.rejects(
    check({ calls: [{ ...call, name: 'reserve' }] }),
    /一条/
  )
  await assert.rejects(check({ calls: [call, call] }), /一条/)
})
test('文字不产生预约，也不能替代时间提议', async () => {
  const reply = await check({ text: '已预约', calls: [] })
  assert.equal(reply.attempts.length, 0)
  assert.equal(reply.original.availability, '未查询预约')
})
test('仅送出时刻和相关判断，重算 14:14 后再核 14:15', async () => {
  let count = 0
  const gateway = {
    async next({ messages, tools }) {
      assert.equal(tools[0].name, 'suggest_start')
      const text = messages[0].text
      assert.doesNotMatch(text, /青禾|座位|轮椅|total|2026-/)
      assert.match(
        text,
        count === 0 ? /"tried":"14:00"/ : /"tried":"14:14"/
      )
      return {
        calls: [
          {
            ...call,
            id: 't' + count,
            args: { start: count++ ? '14:15' : '14:14' },
          },
        ],
      }
    },
  }
  const result = await advise(
    request,
    makeProposer(gateway, request)
  )
  assert.deepEqual(
    result.attempts.map((attempt) => attempt.status),
    ['conflict', 'check_booking']
  )
})
