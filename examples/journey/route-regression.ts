// Node.js 24. Synthetic traces only. No network, accounts or model.
import assert from 'node:assert/strict'

const questions = [
  '南汀精工 3 月 18 日收盘多少钱？', '收盘价是什么意思？',
  '南汀精工 3 月 18 日收在多少钱？', '收盘价是个啥？'
]
const market = {tool:'行情', stock:'南汀精工', date:'3 月 18 日', field:'收盘价', value:100}
const news = {...market, tool:'快讯', field:'盘中价', value:98}
type Trace = {source: typeof market | null, answer: number | string}
const price = {source:market, answer:100}
const definition = '收盘价是证券在一个交易日结束时按交易所规则确定的价格。'
const explanation = {source:null, answer:definition}
const before = [{source:news, answer:98}, explanation]
const broad = [price, {source:null, answer:'请问您想查询哪只股票的收盘价？'}]
const revised = [price, explanation, price, explanation]

// Compare a fixed reference response for this exercise only.
function grade(run: Trace[], count: 2 | 4 = 4) {
  return questions.slice(0,count).map((_, i) => {
    const row = run[i]
    if (!row) return false
    const {source, answer} = row
    if (i === 1 || i === 3) return source === null && answer === definition
    return source !== null && source.tool === market.tool && source.stock === market.stock &&
      source.date === market.date && source.field === market.field &&
      source.value === market.value && answer === market.value
  })
}
for (const [version, run, count] of [['旧版',before,2],['上午那版',broad,2],['复验',revised,4]] as const) {
  console.log(version)
  grade(run,count).forEach((pass,i) => console.log(questions[i], run[i]?.source?.tool ?? '未调用',
    run[i]?.answer ?? '未交卷', pass ? '对' : '错'))
}
assert.deepEqual(grade(before,2), [false,true])
assert.deepEqual(grade(broad,2), [true,false])
assert.deepEqual(grade(revised), [true,true,true,true])
for (const source of [{...news,value:100},{...market,stock:'其他公司'},{...market,date:'3 月 17 日'},
                      {...market,field:'盘中价'},{...market,value:98},null]) {
  assert.equal(grade([{source,answer:100}])[0],false)
}
assert.equal(grade([{source:market,answer:98}])[0],false)
assert.equal(grade([price,{source:market,answer:definition}])[1],false)
assert.equal(grade([price,{source:null,answer:''}])[1],false)
assert.deepEqual(grade(revised.slice(0,3)),[true,true,true,false])
