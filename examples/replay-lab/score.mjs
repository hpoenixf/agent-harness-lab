// MIT — offline synthetic examples, no gateway, network, or Run mutation.
import { readFile, writeFile } from 'node:fs/promises';
import roster from './fixtures/roster.json' with { type:'json' };
import results from './fixtures/answers.json' with { type:'json' };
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

export const batch = {roster,results};
const reportClaim='B 版导出支持 Markdown 和 PDF。[2]';
const correctPage='[2] 产品手册 B（2.0），第 2 页。';
const wrongPage='[2] 产品手册 B（2.0），第 1 页。';
export function wrongPageCopy(good) {
  const parts=good.split(/(\r?\n)/);
  requireValue(parts.filter(s=>s===correctPage).length===1 && parts.includes(reportClaim),'Expected the unchanged Document Desk demo report');
  parts[parts.indexOf(correctPage)]=wrongPage;
  return parts.join('');
}
export function reportReplay(good,candidate) {
  const wrong=wrongPageCopy(good);
  requireValue(candidate===undefined || candidate===wrong,'Expected only the single teaching footnote edit');
  const reordered=good.replace(reportClaim,'B 版导出支持 PDF 和 Markdown。[2]');
  const rubrics={v1:[reportClaim],v2:[reportClaim,correctPage]};
  return Object.fromEntries(Object.entries(rubrics).map(([v,lines])=>[v,
    Object.fromEntries(Object.entries({original:good,wrongPage:wrong,reordered}).map(([name,answer])=>[name,
      grade([{id:'export',lines,veto:[]}],[{id:'export',state:'completed',answer}]).cases[0]]))]));
}
export async function main(args=process.argv.slice(2)) {
  const [action, ...tail] = args; let output;
  if(action==='batch' && !tail.length) {
    output={baseline:grade(batch.roster,batch.results),withoutVetoSentence:grade(batch.roster,batch.results.map(
      r=>r.id==='estimate'?{...r,answer:'预计导出 40 条。'}:r))};
  } else if(action==='make-wrong-page' && tail.length===2) {
    const body=wrongPageCopy(await readFile(tail[0],'utf8'));
    await writeFile(tail[1],body,{flag:'wx',mode:0o600}); output={created:true,changed:'one footnote',sourceModified:false};
  } else if(action==='report' && (tail.length===1 || tail.length===2)) {
    const [original,candidate]=await Promise.all(tail.map(p=>readFile(p,'utf8')));
    output={modelRequests:0,kind:'same-answer, paired frozen-page replay',comparison:reportReplay(original,candidate)};
  } else if(action==='score' && tail.length===2) {
    const [rules,result]=await Promise.all(tail.map(p=>readFile(p,'utf8').then(JSON.parse)));
    output=grade(rules,result);
  } else throw new Error('Usage: node examples/replay-lab/score.mjs batch | report ORIGINAL.md [WRONG.md] | make-wrong-page ORIGINAL.md NEW.md | score ROSTER.json RESULTS.json');
  console.log(JSON.stringify(output,null,2));
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href)
  main().catch(e=>{console.error(e.message);process.exitCode=1});
