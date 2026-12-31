// Node.js 24. Synthetic traces, no model, accounts or network.
import assert from 'node:assert/strict'

const questions = [
  '南汀精工 3 月 18 日收盘多少钱？',
  '南汀精工 3 月 18 日的回购公告里，每股最高出多少钱？',
  '南汀精工 3 月 18 日收在几块几？',
  '南汀精工 3 月 18 日说要买回自家股票，最多肯掏多少钱一股？'
]
const market = {tool:'行情', field:'收盘价', value:100}
const notice = {tool:'公告库', field:'回购价格上限', value:120}
const news = {tool:'快讯', field:'盘中价', value:98}
type Trace = {source: typeof market, answer: number}
const expected = [market, notice, market, notice]
const traces = (...sources: typeof market[]): Trace[] =>
  sources.map(source => ({source, answer:source.value}))
function grade(run: Trace[]) {
  return questions.map((_, i) => {
    const row = run[i], want = expected[i]
    if (!row) return false
    const {source, answer} = row
    return source.tool === want.tool && source.field === want.field &&
      source.value === want.value && answer === want.value
  })
}
const before = traces(news, notice)
const broad = traces(market, market)
const revised = traces(market, notice, market, notice)
for (const [version, run] of [['旧版',before],['初改',broad],['复验',revised]] as const) {
  const scores = grade(run)
  console.log(version)
  run.forEach(({source,answer},i) => console.log(questions[i], answer,
    source.tool, source.field, scores[i] ? '对' : '错'))
}
assert.deepEqual(grade(before).slice(0,2), [false,true])
assert.deepEqual(grade(broad).slice(0,2), [true,false])
assert.deepEqual(grade(revised), [true,true,true,true])
// A lucky number from the wrong field must fail even if the answer matches.
const lucky = traces(market, {...market, value:120})
assert.equal(grade(lucky)[1], false)
assert.equal(grade([{source:market, answer:98}])[0], false)
assert.equal(grade(before)[2], false)
