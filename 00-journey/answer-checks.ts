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

// 第 12 章。来源只精确到分钟，时间在同一天、同一时区。
function first(red:number,black:number) {
  return red===black?'分不出先后':red<black?'红豆':'黑豆'
}
assert.equal(first(19*60,21*60),'红豆')
assert.equal(first(19*60,18*60),'黑豆')
assert.equal(first(19*60,19*60),'分不出先后')

// 第 19 章。直答只能选现成词条；是否答对题另验。
const cards = new Map([['halt','停牌是暂停交易。'],['resume','复牌是恢复交易。']])
function direct(id:string) { return cards.get(id) ?? '查公告' }
for (const s of ['下星期一复牌','下周第一个交易日就能买卖了','']) assert.equal(direct(s),'查公告')
assert.equal(direct('halt'),'停牌是暂停交易。')
function grade(question:'释义'|'日期', answer:string) {
  return answer === (question==='释义' ? '停牌是暂停交易。' : '另行通知')
}
assert(grade('释义',direct('halt')))
assert(!grade('日期',direct('halt')))

// 附录二。只允许选择缺项，追问由程序生成。
const clarify=(slot:string)=>slot==='公司'?'您问的是哪家公司？':null
assert.equal(clarify('公司'),'您问的是哪家公司？')
assert.equal(clarify('下周一复牌，要提醒您吗？'),null)

// 第 20、31 章。累计增幅不能充当单月增幅。只有查到相应月份才算。
const sales={period:'一到九月',growth:20}
const september={period:'九月',lastYear:50000,thisYear:45000}
function septemberGrowth(source?:typeof september) {
  if(source?.period!=='九月' || source.lastYear<=0) return null
  return (source.thisYear-source.lastYear)*100/source.lastYear
}
assert.equal(sales.growth,20)
assert.equal(septemberGrowth(),null)
assert.equal(septemberGrowth({...september,period:sales.period}),null)
assert.equal(septemberGrowth(september),-10)

// 第 22 章。原件和摘要保留用途，重新组装时按本次用途和当前授权检查。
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

// 另验追踪的业务状态。这里用核过的合成公告，不能用模型的自由回答代替。
const evidence=new Map([
  ['函',{deal:'老厂',sellerConfirmed:false}],
  ['承诺',{deal:'老厂',sellerConfirmed:false}],
  ['无关',{deal:'新厂',sellerConfirmed:true}],
  ['到账',{deal:'老厂',sellerConfirmed:true}]
])
const sent:string[]=[]
function checkPayment(id:string,_modelText:string) {
  const n=evidence.get(id)
  if(!active || n?.deal!=='老厂' || !n.sellerConfirmed) return
  sent.push(id)
  active=false
}
for(const id of ['函','承诺','无关','未知']) {
  checkPayment(id,'钱收齐了')
  assert(active)
  assert.equal(sent.length,0)
}
checkPayment('到账','钱收齐了')
assert(!active)
checkPayment('到账','钱收齐了')
assert.deepEqual(sent,['到账'])

// 第 10、33 章。季末持股数来自本次获准查询的三份季报，不从模型回填的数据取。
const rows = [
  {id:'R0',date:'一季末',fund:'青豆',company:'澄川电气',shares:80000},
  {id:'R1',date:'二季末',fund:'青豆',company:'澄川电气',shares:60000},
  {id:'R2',date:'三季末',fund:'青豆',company:'澄川电气',shares:40000}
]
const points=rows.map(({id,date,fund,company,shares})=>({id,date,fund,company,value:shares/10000}))
type Chart={unit:string, data:typeof points}
function valid({unit,data}:Chart) {
  const scale=unit==='万股'?10000:unit==='股'?1:0
  return scale>0 && data.length===rows.length && rows.every((row,i)=>{
    const p=data[i]
    return p?.id===row.id && p.date===row.date && p.fund===row.fund && p.company===row.company &&
      Number.isFinite(p.value) && p.value*scale===row.shares
  })
}
function report(first:Chart, repair:()=>Chart) {
  const chart=first.unit ? first : repair() // 只给缺单位的输入一次补填机会
  return {text:rows.map(r=>r.shares/10000).join('、')+'万股',source:'原季报',chart:valid(chart)}
}
const ok={unit:'万股',data:points}
const blank={...ok,unit:''}
let retries=0
const fallback={text:'8、6、4万股',source:'原季报',chart:false}
assert(report(blank,()=>ok).chart)
assert.deepEqual(report(blank,()=>{retries++;return blank}),fallback)
assert.equal(retries,1)
const altered={...ok,data:points.map((p,i)=>i===2?{...p,value:6}:p)}
assert.deepEqual(report(altered,()=>assert.fail('不能用补单位掩盖错数')),fallback)
assert.deepEqual(report(blank,()=>altered),fallback)
assert(valid({unit:'股',data:points.map(p=>({...p,value:p.value*10000}))}))
for(const change of [{id:'R1'},{company:'云浦新材'},{fund:'另一只基金'},{date:'二季末'}]) {
  assert(!valid({...ok,data:points.map((p,i)=>i===2?{...p,...change}:p)}))
}

// 附录四。段号只在一份报告的一个版本中有效。
const links=[
  ['甲',1,1,7],['甲',1,1,8],['甲',1,2,9],['甲',2,2,8],['乙',1,2,7]
] as const
function refs(book:string,version:number,paragraph:number) {
  return links.filter(([b,v,p])=>b===book && v===version && p===paragraph).map(r=>r[3])
}
assert.deepEqual(refs('甲',1,1),[7,8])
assert.deepEqual(refs('甲',1,2),[9])
assert.deepEqual(refs('甲',2,2),[8])
assert.deepEqual(refs('乙',1,2),[7])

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
