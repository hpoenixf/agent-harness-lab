import { test } from 'node:test'
import assert from 'node:assert/strict'
import { question as request, desk } from './material.mjs'
import { review } from './review.mjs'
import { make, describe } from './plan.mjs'
import { clock, maintenance, seats, validDay } from './rules.mjs'
const check = (patch) => review({ ...request, ...patch })
test('先核对标题下的原文，再核对三条计算', () => {
  const report = make(request)
  assert.deepEqual(
    report.sources.map((source) => source.page),
    [1, 3, 2, 1]
  )
  assert.deepEqual(
    report.findings.map((finding) => finding.ok),
    [true, true, false]
  )
  assert.equal(report.status, 'conflict')
  assert.match(report.body, /重叠 15 分钟。\[3\]\[4\]/)
  assert.equal(report.findings[0].left, 38)
  assert.equal(report.findings[0].required, 37)
  assert.match(report.body, /未查询预约/)
})
test('一分钟与零分钟', () => {
  for (const [start, minutes] of [
    ['14:14', 1],
    ['14:15', 0],
    ['14:16', 0],
  ]) {
    const result = check({ start })
    assert.equal(result.findings[2].overlap, minutes)
    assert.equal(
      result.status,
      minutes ? 'conflict' : 'check_booking'
    )
  }
})
test('开门与关门', () => {
  for (const [start, end, ok] of [
    ['09:15', '17:50', true],
    ['09:14', '11:00', false],
    ['15:00', '17:51', false],
  ])
    assert.equal(check({ start, end }).findings[1].ok, ok)
})
test('总人数含使用轮椅的观众', () => {
  assert.equal(check({ total: 40 }).findings[0].ok, true)
  assert.equal(check({ total: 41 }).findings[0].ok, false)
  assert.equal(
    check({ total: 4, wheelchair: 4 }).findings[0].left,
    null
  )
  assert.equal(
    check({ total: 3, wheelchair: 3 }).findings[0].required,
    0
  )
  assert.equal(seats(desk.pages.spring[1], request).ok, false)
})
test('换季按活动日，旧通知不可借用', () => {
  const old = check({ date: '2026-06-30' }),
    next = check({ date: '2026-07-01' })
  assert.equal(old.edition.id, 'spring')
  assert.equal(old.findings[0].left, 36)
  assert.equal(next.edition.id, 'summer')
  assert.equal(next.findings[0].left, 38)
  assert.equal(old.status, 'incomplete')
  assert.equal(next.status, 'incomplete')
  assert.equal(check({ date: '2026-10-01' }).edition, undefined)
})
test('两个版本同时适用时不挑第一份', () => {
  const library = structuredClone(desk)
  library.editions[0].until = '2026-07-12'
  assert.equal(review(request, library).reason, '版本重叠')
  library.editions.reverse()
  assert.equal(review(request, library).reason, '版本重叠')
})
test('额度不够时不摸下一页', () => {
  const library = structuredClone(desk)
  Object.defineProperty(library, 'schedule', {
    get() {
      throw Error('越过预算')
    },
  })
  for (let budget = 0; budget < 4; budget++) {
    const result = review(request, library, budget)
    assert.equal(result.sources.length, budget)
    assert.equal(result.reason, '额度用完')
  }
})
test('资料残缺和时钟损坏', () => {
  for (const mutate of [
    (library) => library.pages.summer.pop(),
    (library) => (library.pages.summer[1] = '时间另定。'),
    (library) => (library.schedule.hall = '青禾大厅'),
    (library) =>
      (library.schedule.text = library.schedule.text.replace(
        '14:00',
        '99:00'
      )),
    (library) => (library.schedule = null),
    (library) => (library.pages.summer[0] = '请问前台。'),
  ]) {
    const library = structuredClone(desk)
    mutate(library)
    const result = review(request, library)
    assert.equal(result.status, 'incomplete')
    assert.doesNotMatch(describe(result), /没有冲突/)
  }
})
test('不能靠日期自动进位或把人数取整', () => {
  for (const patch of [
    { total: 0 },
    { wheelchair: -1 },
    { wheelchair: 40 },
    { total: 1.1 },
    { date: '2026-02-29' },
    { start: '14:60' },
    { start: '16:00' },
    { start: '18:00' },
  ]) {
    assert.throws(() => check(patch))
  }
  assert.equal(validDay('2026-04-31'), false)
  assert.equal(clock('00:01'), 1)
})
test('逐分钟清点与区间算法独立对照', () => {
  for (let start = 660; start <= 900; start += 5)
    for (const length of [1, 15, 75, 130, 240]) {
      const end = start + length
      let expected = 0
      for (let minute = start; minute < end; minute++)
        if (minute >= 720 && minute < 840) expected++
      assert.equal(
        maintenance(desk.schedule.text, { start, end }).overlap,
        expected
      )
    }
})
