// MIT — offline synthetic examples, no gateway, network, or Run mutation.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const requireValue = (v, msg) => { if (!v) throw new Error(msg); };
const safeId = v => typeof v === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(v);
const strings = a => Array.isArray(a) && a.every(s => typeof s === 'string' && s.length > 0);
const cohort = n => ({ numerator: 0, denominator: n });

/** Grade a frozen roster; an absent row is missing, not silently dropped.
 * Point total and veto are separate and unscored rows have null, never zero. */
export function grade(roster, rows) {
  requireValue(Array.isArray(roster) && roster.length && Array.isArray(rows), 'Invalid roster or results');
  const definitions = new Map(), records = new Map();
  for (const c of roster) {
    requireValue(c && safeId(c.id) && !definitions.has(c.id) && strings(c.lines) && c.lines.length &&
      new Set(c.lines).size === c.lines.length && strings(c.veto), 'Invalid/duplicate case or rule');
    definitions.set(c.id, c);
  }
  for (const r of rows) {
    requireValue(r && definitions.has(r.id) && !records.has(r.id) && ['completed','failed','pending','missing'].includes(r.state), 'Unknown or duplicate result');
    requireValue(r.state === 'completed' ? typeof r.answer === 'string' : r.answer == null, 'Invalid answer/state pair');
    records.set(r.id, r);
  }
  const cases = [], all = cohort(definitions.size), completed = cohort(0);
  let scoreSum = 0, blocked = 0;
  for (const [id, c] of definitions) {
    const r = records.get(id) ?? { state: 'missing' };
    if (r.state !== 'completed') { cases.push({id, state:r.state, judgment:'unscored', points:null, fraction:null}); continue; }
    const lines = new Set(r.answer.split(/\r?\n/).map(s => s.trim()));
    const matched = c.lines.map(s => lines.has(s)), vetoed = c.veto.filter(s => r.answer.includes(s));
    const points = matched.filter(Boolean).length, fraction = points / c.lines.length;
    const judgment = vetoed.length ? 'blocked' : matched.every(Boolean) ? 'pass' : 'fail';
    cases.push({id,state:r.state,judgment,points,max:c.lines.length,fraction,matched,vetoed});
    completed.denominator++; scoreSum += fraction;
    if (judgment === 'blocked') blocked++;
    if (judgment === 'pass') { all.numerator++; completed.numerator++; }
  }
  return {cases, metrics:{passAll:all,passCompleted:completed,
    meanCompleted:completed.denominator ? scoreSum / completed.denominator : null, blocked},
    evidence:{source:'offline replay',modelRequests:0,scope:'exact lines and explicit veto phrases, not an open-ended semantic judge'}};
}

export const batch = {
 roster:[
  {id:'format',lines:['本版提供 PDF。'],veto:[]},
  {id:'history',lines:['导出文件不含操作历史。'],veto:[]},
  {id:'estimate',lines:['预计导出 40 条。'],veto:['保证导出 40 条。']},
  ...['failed-case','queued-case','absent-case'].map(id=>({id,lines:['示例完成。'],veto:[]}))
 ],
 results:[
  {id:'format',state:'completed',answer:'本版提供 PDF。'},
  {id:'history',state:'completed',answer:'导出文件含操作历史。'},
  {id:'estimate',state:'completed',answer:'预计导出 40 条。\n保证导出 40 条。'},
  {id:'failed-case',state:'failed'}, {id:'queued-case',state:'pending'}
 ]
};
const reportClaim='B 版导出支持 Markdown 和 PDF。[2]';
const correctPage='[2] 产品手册 B（2.0），第 2 页。';
const wrongPage='[2] 产品手册 B（2.0），第 1 页。';
export function reportReplay(good) {
  const input=good.split(/\r?\n/);
  requireValue(input.filter(s=>s===correctPage).length===1 && input.includes(reportClaim),'Expected the unchanged Document Desk demo report');
  const wrong=input.map(line=>line===correctPage ? wrongPage : line).join('\n');
  const rubrics={v1:[reportClaim],v2:[reportClaim,correctPage]};
  return Object.fromEntries(Object.entries(rubrics).map(([v,lines])=>[v,
    Object.fromEntries(Object.entries({original:good,wrongPage:wrong}).map(([name,answer])=>[name,
      grade([{id:'export',lines,veto:[]}],[{id:'export',state:'completed',answer}]).cases[0]]))]));
}
export async function main(args=process.argv.slice(2)) {
  const [action, ...tail] = args; let output;
  if(action==='batch' && !tail.length) {
    output={baseline:grade(batch.roster,batch.results),withoutVetoSentence:grade(batch.roster,batch.results.map(
      r=>r.id==='estimate'?{...r,answer:'预计导出 40 条。'}:r))};
  } else if(action==='report' && tail.length===1) {
    output={modelRequests:0,kind:'same-answer, paired frozen-page replay',comparison:reportReplay(await readFile(tail[0],'utf8'))};
  } else if(action==='score' && tail.length===2) {
    const [rules,result]=await Promise.all(tail.map(p=>readFile(p,'utf8').then(JSON.parse)));
    output=grade(rules,result);
  } else throw new Error('Usage: node examples/replay-lab/score.mjs batch | report REPORT.md | score ROSTER.json RESULTS.json');
  console.log(JSON.stringify(output,null,2));
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href)
  main().catch(e=>{console.error(e.message);process.exitCode=1});
