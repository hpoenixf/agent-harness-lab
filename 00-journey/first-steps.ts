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

// 第 10 章。青豆基金的模拟季报。只按季末持股数比较，不能从名次推断买卖。
type Filing = {fund:string,period:string,allowed:boolean,topTen:Map<string,number>}
// 只摘录相关行。CC01 是澄川电气，YP02 是云浦新材，均为虚构代码。
const stock='CC01'
const q2:Filing={fund:'青豆',period:'样本年Q2',allowed:true,topTen:new Map([[stock,60000]])}
// 先放三季度的第八名，再放第六名。按行号取第一笔会取错股票。
const q3:Filing={...q2,period:'样本年Q3',topTen:new Map([['YP02',30000],[stock,40000]])}
const archive=new Map<string,Filing>([['Q2',q2],['Q3',q3],
  ['other',{...q3,fund:'另一只基金'}],['denied',{...q3,allowed:false}],
  ['old',{...q3,period:'上年Q3'}]])
function lookup(id:string,period:string) {
  const report=archive.get(id)
  return report?.allowed && report.fund===q2.fund && report.period===period ? report.topTen : null
}
let comparisons=0
function match(a:Map<string,number>,b:Map<string,number>,stock:string) {
  comparisons++
  const before=a.get(stock), after=b.get(stock)
  if(before===undefined || after===undefined)
    return {before,after,delta:null,text:'有一期未列入前十，无法比较股数'}
  const delta=after-before
  const text=delta===0 ? '两季末都是'+before+'股' :
    '三季度末比二季度末'+(delta<0?'少':'多')+Math.abs(delta)+'股'
  return {before,after,delta,text}
}
function compare(id:string, _modelText:string) {
  const a=lookup('Q2',q2.period), b=lookup(id,q3.period)
  if(!a || !b) return {before:undefined,after:undefined,delta:null,text:'缺可用的季报，暂时没法比'}
  return match(a,b,stock)
}
const wrong='青豆基金已清仓澄川电气，六万股全部卖出。'
function trial(label:string,id:string) {
  const start=comparisons
  const value=compare(id,wrong)
  assert.doesNotMatch(value.text,/清仓|卖出/)
  if(comparisons===start) assert.equal(value.text,'缺可用的季报，暂时没法比')
  else if(value.delta===null) assert.equal(value.text,'有一期未列入前十，无法比较股数')
  else if(value.delta===0) assert.equal(value.text,'两季末都是60000股')
  else assert.equal(value.text,'三季度末比二季度末少20000股')
  return {情形:label,编号:'Q2 + '+id,脚本执行:comparisons>start?'是':'否',
    二季末:value.before??'—',三季末:value.after??'—',差额:value.delta??'—'}
}
archive.delete('Q3')
const missing=trial('缺三季报','Q3')
const other=trial('另一只基金','other')
const duplicate=trial('重复二季报','Q2')
for(const bad of ['青豆','old','denied']) assert.equal(compare(bad,wrong).delta,null)
assert.equal(comparisons,0)
for(const row of [missing,other,duplicate]) {
  assert.equal(row.脚本执行,'否')
  assert.equal(row.差额,'—')
}
archive.set('Q3',{...q3,topTen:new Map([['YP02',30000]])})
const unlisted=trial('未列前十','Q3')
assert.equal(comparisons,1)
assert.equal(unlisted.脚本执行,'是')
assert.equal(unlisted.三季末,'—')
assert.equal(unlisted.差额,'—')
archive.set('Q3',{...q3,topTen:new Map([[stock,60000]])})
const same=trial('持平','Q3')
archive.set('Q3',q3)
const fewer=trial('书中两期','Q3')
assert.equal(same.差额,0)
assert.deepEqual([fewer.二季末,fewer.三季末,fewer.差额],[60000,40000,-20000])
assert.equal(comparisons,3)
console.log('青豆基金 · 澄川电气（单位为股，— 表示没有可用的数值）')
console.table([missing,other,duplicate,unlisted,same,fewer])

// 11 章。手动放行第二路，不靠定时器赌先后。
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

// 第 14 章补充练习。断线时故意丢掉已读回执。重连查状态，不再发起模型请求。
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

// 18、24 章。虚构日历，依次给出已经收盘的日期。
const closes=['周四','周五','下周一']
function latest(days:string[]) {
  if(days.length<2) return null
  return days.slice(-2)
}
assert.equal(latest(['周四']),null)
assert.deepEqual(latest(closes.slice(0,2)),['周四','周五']) // 下周一上午试发
assert.deepEqual(latest(closes),['周五','下周一']) // 下周一收盘后再取
console.log('季报对照、两路日报、断线补回执和交易日检查通过')
