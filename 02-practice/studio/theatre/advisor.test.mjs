import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advise } from './advisor.mjs'
import { desk, question as request } from './material.mjs'
test('等设备检查结束后再准备', async () => {
  const result = await advise(request)
  assert.equal(result.original.status, 'conflict')
  assert.deepEqual(
    result.attempts.map((attempt) => attempt.question.start),
    ['14:15']
  )
  assert.equal(result.attempts[0].question.end, '16:00')
  assert.equal(result.attempts[0].availability, '未查询预约')
})
test('提议者不得改变人数、替原报告改字或越过半小时', async () => {
  for (const idea of [
    { start: '14:15', total: 38 },
    { start: '14:31' },
    { start: '14:60' },
    { start: '14:00' },
    { start: '13:00' },
  ]) {
    const result = await advise(request, (last) => {
      last.question.total = 1
      return idea
    })
    assert.equal(result.attempts.length, 0)
    assert.equal(result.original.question.total, 39)
  }
  const result = await advise(request, () => ({ start: '14:30' }))
  assert.equal(result.attempts.length, 1)
})
test('座位不足或资料欠缺时不再建议改时间', async () => {
  for (const patch of [{ total: 41 }, { date: '2026-07-12' }]) {
    const result = await advise({ ...request, ...patch }, () =>
      assert.fail('不该询问')
    )
    assert.equal(result.attempts.length, 0)
  }
})
test('跟着新通知改变建议', async () => {
  const library = structuredClone(desk)
  library.schedule.text = library.schedule.text.replace(
    '14:00',
    '14:12'
  )
  const result = await advise(request, undefined, library)
  assert.equal(result.attempts[0].question.start, '14:27')
})
test('三次没解决就带回全部尝试', async () => {
  let count = 0
  const result = await advise(request, () => ({
    start: '14:0' + ++count,
  }))
  assert.equal(count, 3)
  assert.equal(result.attempts.length, 3)
  assert.ok(
    result.attempts.every(
      (attempt) => attempt.status === 'conflict'
    )
  )
})
