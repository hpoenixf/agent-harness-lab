// Node 24，纯本地合成样本。各段独立演示一个可检验的约定。
import assert from 'node:assert/strict'

// 附录一。一次提问可以没有模型请求。实际发出的调用结果单独记。
type Call = {id:string, question:string, source:'程序'|'模型', request:string|null, allowed:boolean}
const calls:Call[] = [
  {id:'T8',question:'Q6',source:'程序',request:null,allowed:false},
  {id:'T9',question:'Q7',source:'模型',request:'M1',allowed:true}
]
const forQuestion = (q:string) => calls.filter(c => c.question===q)
assert.deepEqual(forQuestion('Q6').map(c=>[c.id,c.request,c.allowed]),[['T8',null,false]])
function carried(q:string, sent:string[]) {
  return forQuestion(q).filter(c=>c.allowed && sent.includes(c.id)).map(c=>c.id)
}
assert.deepEqual(carried('Q7',[]),[])
assert.deepEqual(carried('Q7',['T9']),['T9'])

// 第 14 章。来源只精确到分钟，时间在同一天、同一时区。
function first(red:number,black:number) {
  return red===black?'分不出先后':red<black?'红豆':'黑豆'
}
assert.equal(first(19*60,21*60),'红豆')
assert.equal(first(19*60,18*60),'黑豆')
assert.equal(first(19*60,19*60),'分不出先后')

// 第 20 章。直答只能选现成词条；是否答对题另验。
const cards = new Map([['halt','停牌是暂停交易。'],['resume','复牌是恢复交易。']])
function direct(id:string) { return cards.get(id) ?? '查公告' }
for (const s of ['下星期一复牌','下周第一个交易日就能买卖了','']) assert.equal(direct(s),'查公告')
assert.equal(direct('halt'),'停牌是暂停交易。')
function grade(question:'释义'|'日期', answer:string) {
  return answer === (question==='释义' ? '停牌是暂停交易。' : '另行通知')
}
assert(grade('释义',direct('halt')))
assert(!grade('日期',direct('halt')))

// 第 23 章。原件和摘要保留用途，重新组装时按本次用途和当前授权检查。
const history = [{id:'持仓',restricted:true},{id:'持仓摘要',restricted:true},{id:'公开公告',restricted:false}]
function send(purpose:'挑题'|'读公告', granted:boolean) {
  return history.filter(x=>!x.restricted || (purpose==='挑题' && granted)).map(x=>x.id)
}
assert.deepEqual(send('挑题',true),['持仓','持仓摘要','公开公告'])
assert.deepEqual(send('挑题',false),['公开公告'])
assert.deepEqual(send('读公告',true),['公开公告'])

// 第 31 章。复位测试追踪后必须实际处理下一份公告。
const seen:string[]=[]
let active=false
function receive(id:string) { if(active) seen.push(id) }
receive('停用时')
assert.equal(seen.length,0)
active=true
receive('次日公告')
assert.deepEqual(seen,['次日公告'])

// 第 33 章。只补一次，缺单位时保留三行正文和原表入口。
const report = (unit:string, retry:string) => ({
  text:'八万、六万、四万股', source:'原表', chart:(unit || retry)==='万股'
})
assert(report('','万股').chart)
assert.deepEqual(report('',''),{text:'八万、六万、四万股',source:'原表',chart:false})

// 第 35 章。两个入口共用业务判断，重试同一委托只建一条。
const created = new Map<string,{price:number,reminder:number}>()
function submit(_entry:'手填'|'对话',id:string,allowed:boolean,price:number) {
  if (!allowed || !Number.isFinite(price) || price<=0) return '拒绝'
  const old=created.get(id)
  if (old) return old.price===price?old.reminder:'条件冲突'
  const reminder=73+created.size
  created.set(id,{price,reminder})
  return reminder
}
for (const entry of ['手填','对话'] as const) {
  assert.equal(submit(entry,'A',false,100),'拒绝')
  assert.equal(submit(entry,'A',true,0),'拒绝')
}
assert.equal(submit('手填','A',true,100),73)
assert.equal(submit('对话','A',true,100),73)
assert.equal(submit('对话','A',true,99),'条件冲突')
assert.equal(created.size,1)
assert.equal(submit('对话','B',true,100),74) // 明确另办一条，条件相同也有新号
console.log('提问追踪、时间并列、直答、授权、追踪复位、图表和共用入口检查通过')
