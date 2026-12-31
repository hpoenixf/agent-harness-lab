// Node.js 24. 只用合成数据和本地函数，调用单是教学示意。
import assert from 'node:assert/strict'

// 2—3 章。函数留在服务里，调用结果要对得上发起它的那张单。
const holdings = [{name:'黄豆', shares:2000},{name:'绿豆', shares:800}]
const question = '我买了哪些基金？'
const tools = [{name:'查持仓',help:'查询基金份额。基金名留空则查全部。'}]
type Request = {id:number,name:string,fund:string}
const call = {id:1,name:'查持仓',fund:''}
let reads=0
function execute(input:Request|string, allowed:boolean) {
  if(typeof input==='string' || input.name!==tools[0].name || !allowed) return null
  reads++
  return {id:input.id, rows:holdings.filter(row=>!input.fund || row.name===input.fund)}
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

// 11 章。模拟同一机构、已核对季度的两张表。空数组代表有表但未列示。
type Table = {code:string,shares:number}[]
function publish(previous:Table,current:Table|null,_draft:string) {
  if(current===null) return '缺二季度报告，没法比'
  const a=previous.find(x=>x.code==='远帆'), b=current.find(x=>x.code==='远帆')
  if(!b) return '本期未列示'
  if(!a) return '上期未列示'
  const diff=b.shares-a.shares
  return diff===0?'持平':(diff>0?'多':'少')+Math.abs(diff)+'股'
}
const compare=(t:Table|null)=>publish([{code:'远帆',shares:60000}],t,'六万股全卖了')
assert.equal(compare(null),'缺二季度报告，没法比')
assert.equal(compare([]),'本期未列示')
assert.equal(compare([{code:'远帆',shares:40000}]),'少20000股')
assert.equal(compare([{code:'远帆',shares:0}]),'少60000股')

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

// 19、25 章。虚构日历，依次给出已经收盘的日期。
const closes=['周四','周五','下周一']
function latest(days:string[]) {
  if(days.length<2) return null
  return days.slice(-2)
}
assert.equal(latest(['周四']),null)
assert.deepEqual(latest(closes.slice(0,2)),['周四','周五']) // 下周一上午试发
assert.deepEqual(latest(closes),['周五','下周一']) // 下周一收盘后再取
console.log('三种持仓材料、两路日报、两次取交易日均通过')
