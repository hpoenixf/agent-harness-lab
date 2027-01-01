// Offline teaching example. The server session, stock, database and push channel
// are fixtures. AI SDK actually validates inputs and handles tool approvals.
import assert from 'node:assert/strict';
import { generateText, tool } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { z } from 'zod';

const draft = {stock:'甲', target:100, frequency:'once'};
function fixture(){
  return {user:'u', writable:true, rows:new Map(), executions:0};
}
function save(env, input, current){
  if (!env.writable) return {state:'denied'};
  const row = current && env.rows.get(current.id);
  if (current && (!row || row.owner !== env.user || row.revision !== current.revision))
    return {state:'conflict'};
  const id = current?.id ?? String(17+env.rows.size);
  const task = {id, owner:env.user, revision:(row?.revision ?? 0)+1, ...input};
  env.rows.set(id,task);
  return {state:'active', id, target:task.target, revision:task.revision};
}
// A single synthetic feed, crossing the threshold twice per day.
function count(task, days){
  const fired = new Set();
  return days.map((quotes, day) => {
    for (let i=1;i<quotes.length;i++){
      if (quotes[i-1] < task.target && quotes[i] >= task.target &&
          (!fired.size || task.frequency==='daily')) fired.add(day);
    }
    return Number(fired.has(day));
  });
}
const day = [99,100,101,99,100];
const reply = (part, reason='stop') => ({
  content:[part], finishReason:{unified:reason,raw:reason},
  usage:{inputTokens:{total:0},outputTokens:{total:0}}, warnings:[]
});
const taskSchema = z.strictObject({stock:z.literal('甲'),target:z.number().positive(),
  frequency:z.enum(['once','daily'])});
async function request(env, {input=draft, current, approve=true, expire=false, brokenCard=false}={}){
  const action = current ? 'changeWatch' : 'createWatch';
  const prompt = current ? '把选中的提醒改到一百零五元。' :
    input.frequency==='daily' ? '甲涨到一百元，每天提醒一次。' : '甲涨到一百元，提醒我一次。';
  const model = new MockLanguageModelV4({doGenerate:[
    reply({type:'tool-call',toolName:action,toolCallId:'call-A',input:JSON.stringify(input)},'tool-calls'),
    reply({type:'text',text:'已设置'}) // deliberately unreliable, even when denied
  ]});
  let receipt;
  const options = {model,maxRetries:0,tools:{
    [action]:tool({
      description:current?'修改选中任务的目标价':'添加一个价格提醒',
      inputSchema:current?z.strictObject({target:z.number().positive()}):taskSchema,
      execute: async args=>{
        env.executions++;
        const task = current ? {stock:current.stock,frequency:current.frequency,target:args.target} : args;
        return receipt=save(env,task,current);
      }
    })
  },toolApproval:{[action]:'user-approval'}};
  const messages=[{role:'user',content:current ?
    '已选 '+current.stock+'，原目标价 '+current.target+'，频率 '+current.frequency+'。'+prompt :
    prompt}];
  const first=await generateText({...options,messages});
  assert.equal(receipt,undefined);
  const approval=first.content.find(p=>p.type==='tool-approval-request');
  if (!approval) {
    assert(first.content.some(p=>p.type==='tool-call' && p.invalid));
    return {state:'invalid'};
  }
  // Simulate a trusted server loading the original request, not accepting
  // model-written identity fields or client-supplied conversation history.
  if(expire) env.writable=false;
  const answer=await generateText({...options,messages:[
    ...messages,...first.response.messages,
    {role:'tool',content:[{type:'tool-approval-response',approvalId:approval.approvalId,approved:approve}]}
  ]});
  assert.equal(answer.text,'已设置');
  if (!approve) {assert.equal(receipt,undefined);return {state:'declined'};}
  assert(receipt);
  if(receipt.state!=='active') return receipt;
  const card=brokenCard ? 'unavailable' : 'ready';
  return {...receipt,card};
}
for (const [label,params,state,n,rows] of [
  ['拒绝', {approve:false},'declined',0,0],
  ['批准', {},'active',1,1],
  ['权限失效',{expire:true},'denied',1,0],
  ['多填账户',{input:{...draft,account:'v'}},'invalid',0,0],
  ['卡片失败',{brokenCard:true},'active',1,1]
]){
  const env=fixture();
  const result=await request(env,params);
  assert.deepEqual([result.state,env.executions,env.rows.size],[state,n,rows]);
  if (params.brokenCard) {
    assert.equal(result.card,'unavailable');
    const readCard = id => env.rows.get(id);
    for (let i=0;i<2;i++) assert.equal(readCard(result.id).id,'17');
    assert.equal(env.executions,1);
    assert.equal(env.rows.size,1);
  }
  console.log(label,result.state,env.executions,env.rows.size);
}
const env=fixture();
await request(env);
const current=env.rows.get('17');
assert.deepEqual(count(current,[day,day]),[1,0]);
const change={current,input:{target:105}};
await request(env, change);
assert.equal(env.rows.size,1);
assert.equal(env.rows.get('17').target,105);
assert.deepEqual(count(env.rows.get('17'),[[99,100,101]]),[0]);
assert.deepEqual(count(env.rows.get('17'),[[99,105]]),[1]);
assert.equal((await request(env,change)).state,'conflict');
console.log('改价 17，100 静，105 响；旧版本拒绝');
const daily=fixture();
await request(daily,{input:{...draft,frequency:'daily'}});
assert.deepEqual(count(daily.rows.get('17'),[day,day]),[1,1]);
const form=fixture();
save(form,{...draft,frequency:'daily'});
assert.deepEqual(form.rows,daily.rows);
console.log('一次 1/0，每天 1/1，表单和工具写入一致');

// Same rule under two different starting states: a second candidate
// that does nothing should fail in an isolated account.
const measure = account => [...account.rows.values()].reduce(
  (n,task) => n+count(task,[day])[0],0);
const shared = fixture();
await request(shared);
const idle = account => measure(account);
assert.equal(idle(shared),1);
assert.equal(idle(fixture()),0);
console.log('空操作测试，沿用旧账户误得 1，新账户为 0');
