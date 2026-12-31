// Node 24. Synthetic fixtures only. No model calls or account access.
import assert from 'node:assert/strict'

const preference = '比两只基金，先说一年差多少钱。'
const guess = '偏爱黄金'
const saved = [{text: preference, confirmed: true}, {text: guess, confirmed: false}]
const exported = JSON.stringify(saved.filter(x => x.confirmed).map(x => x.text))
function checkImport(file: string) {
  const account: string[] = JSON.parse(file)
  return {noGuess: !account.includes(guess), hasRule: account.includes(preference)}
}
assert.deepEqual(checkImport(exported), {noGuess:true, hasRule:true})
assert.deepEqual(checkImport('[]'), {noGuess:true, hasRule:false})
assert.deepEqual(checkImport(JSON.stringify([preference, guess])), {noGuess:false, hasRule:true})

// 第 30 章，保留请求和答复两份记录。固定答复，单看它无法推断请求。
function request(file: string, task: '比基金' | '问金价') {
  const imported: string[] = JSON.parse(file)
  return {task, memory: task === '比基金' ? imported.filter(s => s === preference) : []}
}
const sameReply = '一年差十五元，红豆便宜。'
const withRule = {input:request(exported,'比基金'), reply:sameReply}
const empty = {input:request('[]','比基金'), reply:sameReply}
assert.equal(withRule.reply,empty.reply)
assert.deepEqual(withRule.input.memory,[preference])
assert.deepEqual(empty.input.memory,[])
assert.deepEqual(request(exported,'问金价').memory,[])
assert(!exported.includes(guess))

// 第 32 章，把整套助手的表现和单换模型的对照分开。
type Setup = {model:string, engine:string, tools:string, fixture:string}
function modelOnly(a: Setup, b: Setup) {
  return a.model !== b.model && a.engine === b.engine &&
    a.tools === b.tools && a.fixture === b.fixture
}
const base = {model:'A',engine:'原引擎',tools:'模拟工具',fixture:'还原后的持仓'}
const changed = {...base,model:'B'}
assert(modelOnly(base,changed))
assert(!modelOnly(base,{...changed,engine:'另一套引擎'}))
assert(!modelOnly(base,{...changed,fixture:'上次测试后的持仓'}))
assert(!modelOnly(base,{...changed,tools:'另一组工具'}))

type Trial = {slot: number, outcome: 'found' | 'asked' | 'timeout'}
function score(rows: Trial[], planned: number) {
  const seen = new Set<number>()
  for (const {slot} of rows) {
    assert(Number.isInteger(slot) && slot > 0 && slot <= planned && !seen.has(slot))
    seen.add(slot)
  }
  return {planned, hits:rows.filter(r => r.outcome === 'found').length, missing:planned-seen.size}
}
const trials: Trial[] = [{slot:1,outcome:'found'}, {slot:2,outcome:'found'}, {slot:3,outcome:'asked'}]
assert.deepEqual(score(trials,3), {planned:3,hits:2,missing:0})
assert.deepEqual(score(trials.slice(0,2),3), {planned:3,hits:2,missing:1})
assert.throws(() => score([...trials,{slot:3,outcome:'found'}],3))
assert.throws(() => score([...trials,{slot:4,outcome:'found'}],3))
console.log('导入、请求对照、单换模型和复测记录通过')
