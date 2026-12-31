// Node.js 24. 只用合成数据和本地函数，调用单是教学示意。
import assert from 'node:assert/strict'

// 2—3 章。函数留在服务里，调用结果要对得上发起它的那张单。
const holdings = [{name:'黄豆', shares:2000},{name:'绿豆', shares:800}]
const question = '我买了哪些基金？'
const tools = [{name:'查持仓',help:'查询基金份额。基金名留空则查全部。'}]
type Request = {id:number,name:string,fund:string}
const call = {id:1,name:'查持仓',fund:''}
let reads=0
const handlers=new Map([['查持仓',(fund:string)=>{
  reads++
  return holdings.filter(row=>!fund || row.name===fund)
}]])
function execute(input:Request|string, allowed:boolean) {
  if(typeof input==='string' || !allowed) return null
  const run=handlers.get(input.name)
  return run ? {id:input.id,rows:run(input.fund)} : null
}
assert.equal(execute('请查持仓',true),null)
assert.equal(execute(call,false),null)
assert.equal(execute({...call,name:'读别的文件'},true),null)
assert.equal(reads,0)
const result=execute(call,true)
assert(result && result.id===call.id && result.rows.length===2)
console.log('第一趟',{question,tools},'第二趟',{question,call,result})

// 4 章。现在没有持仓，不能推出从来没有买过。
function message(rows:typeof holdings|null) {
  if(rows===null) return '查询超时，请稍后再试'
  return rows.length ? '有持仓' : '你目前没有持仓'
}
assert.notEqual(message([]),message(null))
console.log('甲',message([]),'乙',message(null))

// 11 章。两份测试报告都只取同一家机构的同一只股票，单位为股。
let comparisons=0
function compare(june:number|null, _modelText:string) {
  if(june===null) return {delta:null,text:'缺二季度报告，没法比'}
  comparisons++
  const march=60000
  const delta=june-march
  const text=delta===0?'两次都是六万股':
    '比三月底'+(delta<0?'少':'多')+Math.abs(delta)+'股'
  return {delta,text}
}
const wrong='六万股全卖了'
const missing=compare(null,wrong)
assert.deepEqual(missing,{delta:null,text:'缺二季度报告，没法比'})
assert.equal(comparisons,0)
const same=compare(60000,wrong)
const fewer=compare(40000,wrong)
assert.deepEqual(same,{delta:0,text:'两次都是六万股'})
assert.deepEqual(fewer,{delta:-20000,text:'比三月底少20000股'})
assert.equal(comparisons,2)
console.table([missing,same,fewer])

// 13 章。手动放行第二路，不靠定时器赌先后。
const black=Promise.withResolvers<string>()
const screen:string[]=[]
const second=Promise.all([Promise.resolve('红豆 19:00'),black.promise])
  .then(()=>screen.push('已拿齐两份公告'),()=>screen.push('黑豆超时，不能比较'))
const first=Promise.resolve('黄豆第一').then(row=>screen.push(row))
await first
assert.deepEqual(screen,['黄豆第一'])
black.reject(new Error('超时'))
await second
assert.deepEqual(screen,['黄豆第一','黑豆超时，不能比较'])

// 16 章。断线时故意丢掉已读回执。重连查状态，不再发起模型请求。
const server = new Map<string,string>()
let requests=0
function ask(id:string) {
  server.set(id,'送达')
  requests++
}
ask('Q1')
let screenState=server.get('Q1')
server.set('Q1','已读')
assert.equal(screenState,'送达')
screenState=server.get('Q1')
assert.equal(screenState,'已读')
assert.equal(requests,1)

// 19、25 章。虚构日历，依次给出已经收盘的日期。
const closes=['周四','周五','下周一']
function latest(days:string[]) {
  if(days.length<2) return null
  return days.slice(-2)
}
assert.equal(latest(['周四']),null)
assert.deepEqual(latest(closes.slice(0,2)),['周四','周五']) // 下周一上午试发
assert.deepEqual(latest(closes),['周五','下周一']) // 下周一收盘后再取
console.log('三份比较结果、两路日报、断线补回执和交易日检查通过')
