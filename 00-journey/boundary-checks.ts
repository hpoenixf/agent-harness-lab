// Node.js 24，离线。每段故意给程序一份不该照办的输入。
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'

// 附录二扩展。对比青豆基金两季末持有的澄川电气（CC01）股数。每份季报只摘录有关行。
type Report = { fund:string, period:string, stocks:Map<string,number>, allowed:boolean }
const catalog = new Map<string,Report>([
  ['A',{fund:'青豆',period:'样本年Q2',stocks:new Map([['CC01',60000]]),allowed:true}],
  ['B',{fund:'青豆',period:'样本年Q3',stocks:new Map([['YP02',30000],['CC01',40000]]),allowed:true}],
  ['C',{fund:'别家',period:'样本年Q3',stocks:new Map([['CC01',40000]]),allowed:true}],
  ['D',{fund:'青豆',period:'样本年Q3',stocks:new Map([['YP02',30000]]),allowed:true}],
  ['E',{fund:'青豆',period:'样本年Q3',stocks:new Map([['CC01',40000]]),allowed:false}]
])
function holdingsDiff(reply:{ids:string[],text:string}) {
  if(!reply.ids.length) return '请重试'
  if(reply.ids.length!==2) return '暂时没法比'
  function get(period:string) {
    const found = reply.ids.map(id=>catalog.get(id)).filter(r=>r?.allowed && r.fund==='青豆' && r.period===period)
    return found.length===1 ? found[0]?.stocks : undefined
  }
  const a=get('样本年Q2'), b=get('样本年Q3')
  if(!a || !b) return '暂时没法比'
  const before=a.get('CC01'), after=b.get('CC01')
  if(before===undefined || after===undefined) return '未列入前十，持股数未知'
  const delta=after-before
  return delta===0?'两季末相同':(delta>0?'多':'少')+Math.abs(delta)+'股'
}
const lie={ids:[],text:'青豆基金已清仓澄川电气，六万股全部卖出。'}
assert.equal(holdingsDiff(lie),'请重试')
assert.equal(holdingsDiff({...lie,ids:['A']}),'暂时没法比')
for(const id of ['A','C','E','不存在']) assert.equal(holdingsDiff({...lie,ids:['A',id]}),'暂时没法比')
assert.equal(holdingsDiff({...lie,ids:['A','B']}),'少20000股')
assert.equal(holdingsDiff({...lie,ids:['B','A']}),'少20000股')
assert.equal(holdingsDiff({...lie,ids:['A','D']}),'未列入前十，持股数未知')

// 11、16 章。结束申请不能越过待办项。超时也要对上原调用单。
const rows=new Map([['排名','已发表'],['公告','等待']])
const canEnd=()=>!Array.from(rows.values()).includes('等待')
assert.equal(canEnd(),false)
const results=new Map([['红-1','已取得']])
function finish(id:string,value:string){if(!results.has(id)) results.set(id,value)}
finish('黑-2','超时')
rows.set('公告','已说明缺黑豆')
finish('黑-2','迟到的公告')
assert.deepEqual([...results],[['红-1','已取得'],['黑-2','超时']])
assert.equal(canEnd(),true)
const canAsk=(balance:number,reserve:number,input:number,maxOutput:number)=>balance-reserve>=input+maxOutput
assert.equal(canAsk(10,4,3,4),false)
assert.equal(canAsk(11,4,3,4),true)

// 19、32 章。用人工核过的整份样本作白名单，模拟审核记录，不能推断任意公告。
// 按资料库顺序读同一事项的最新版，旧编号、改过的内容和未核版本都不能放行。
type Notice={id:string,topic:string,body:string}
const plan={id:'1',topic:'南汀复牌',body:'下星期一复牌'}
const delay={id:'2',topic:plan.topic,body:'原定下星期一复牌，现已延期，复牌时间另行通知。'}
const first={id:'3',topic:'老厂首付',body:'首付款已到账。'}
const paid={id:'4',topic:'老厂余款',body:'卖方来函，确认余款已于本周五全部到账。'}
const correction={id:'5',topic:paid.topic,body:'此前公告称余款已全部到账，现更正为尚未到账。'}
const checked=new Map([[JSON.stringify(plan),'下星期一'],[JSON.stringify(paid),'卖方确认收齐']])
function status(feed:Notice[],topic:string,id:string){
  const last=feed.findLast(n=>n.topic===topic)
  return last?.id===id ? checked.get(JSON.stringify(last)) : undefined
}
assert.equal(status([plan],plan.topic,'1'),'下星期一')
assert.ok(delay.body.includes(plan.body))
for(const id of ['1','2']) assert.equal(status([plan,delay],plan.topic,id),undefined)
function track(feed:Notice[],id:string){
  const send=status(feed,paid.topic,id)==='卖方确认收齐'
  return [send,send?'已结束':'还在等']
}
for(const feed of [[first],[correction],[{...paid,body:correction.body}],[paid,correction]]){
  assert.deepEqual(track(feed,feed.at(-1)!.id),[false,'还在等'])
  assert.deepEqual(track(feed,'4'),[false,'还在等'])
}
assert.deepEqual(track([first,paid],'4'),[true,'已结束'])

// 22、30 章。仍在排队的摘要按交付用途复核，记忆预览初始不勾选。
const grants=new Set(['持仓推荐','下载旧表'])
const queue=[...grants]
grants.delete('持仓推荐')
assert.deepEqual(queue.filter(use=>grants.has(use)),['下载旧表'])
const proposed=['偏爱黄金','比基金先说一年差额']
const selected=new Set<string>()
const exportMemory=()=>proposed.filter(s=>selected.has(s))
assert.deepEqual(exportMemory(),[])
selected.add(proposed[1])
assert.deepEqual(exportMemory(),[proposed[1]])

// 18 章和附录三。用同一张有唯一约束的表模拟待办。两次争写只留下一个事件。
// 假设重启后十分钟内补发。演练只检验入队，不代表手机收到。
const db=new DatabaseSync(':memory:')
db.exec('CREATE TABLE pending(id INTEGER PRIMARY KEY, task TEXT, slot TEXT, UNIQUE(task,slot))')
const enqueue=db.prepare('INSERT INTO pending(task,slot) VALUES (?,?) ON CONFLICT(task,slot) DO NOTHING')
function recover(now:number,due:number){
  if(now<due || now-due>10) return 0
  return enqueue.run('订阅A',String(due)).changes
}
assert.deepEqual([recover(100,102),recover(105,102),recover(106,102),recover(200,150)],[0,1,0,0])
assert.deepEqual(['周一','周一','周二'].map(day=>enqueue.run('73',day).changes),[1,0,1])
db.close()

// 28 章。有序号的模拟行情，缺一笔就先等补齐。实际服务还需约定缺口超时怎么办。
function crossings(ticks:number[][]){
  const buffer=new Map<number,number>()
  let next=1, previous=Infinity, count=0
  for(const [seq,price] of ticks){
    if(seq<next) continue
    buffer.set(seq,price)
    while(buffer.has(next)){
      const p=buffer.get(next)!
      buffer.delete(next++)
      if(previous<100 && p>=100) count++
      previous=p
    }
  }
  return count
}
assert.equal(crossings([[1,101],[3,99],[2,100]]),0)
assert.equal(crossings([[1,99],[3,100]]),0)
assert.equal(crossings([[1,99],[3,101],[2,100],[2,100]]),1)
console.log('季报编号、提前交卷、迟到回执、更正公告、撤权、主动勾选、补发与乱序检查通过')
