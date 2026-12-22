import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { inspectSkill, sampleHost } from '../lessons/skill-and-snapshots/skill-preflight.mjs';
import { compare } from '../lessons/skill-and-snapshots/compare.mjs';
const root=fileURLToPath(new URL('../lessons/skill-and-snapshots/',import.meta.url));
const alpha=join(root,'fixtures/alpha.json'),beta=join(root,'fixtures/beta.csv');
const start='2026-10-01',end='2026-10-31';
const command=(script,...args)=>spawnSync(process.execPath,[join(root,script),...args],{encoding:'utf8'});
async function withRight(t,transform) {
  const dir=await mkdtemp(join(tmpdir(),'lab-snapshot-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const right=join(dir,'changed.csv'); await writeFile(right,transform(await readFile(beta,'utf8')));
  return compare({left:alpha,right,start,end});
}
test('both CLI Host modes inspect the actual registered tools without dispatch or changing the method',()=>{
  const read=command('skill-preflight.mjs','read-only'),both=command('skill-preflight.mjs','with-save');
  assert.equal(read.status,0,read.stderr);assert.equal(both.status,0,both.stderr);
  const a=JSON.parse(read.stdout),b=JSON.parse(both.stdout);
  assert.equal(a.passed,true);assert.equal(a.hostReady,false);assert.equal(a.automaticInjection,false);
  assert.deepEqual(a.missingInSampleHost,['save_report']);assert.deepEqual(b.missingInSampleHost,[]);
  assert.equal(b.hostReady,true);assert.equal(a.methodSha256,b.methodSha256);
  assert.equal(command('skill-preflight.mjs','unknown').status,1);
});
test('method changes and missing materials diagnosed independently of registry availability',async()=>{
  const original=await readFile(join(root,'fixtures/method/skill.md'),'utf8');
  const host=sampleHost('with-save');const edited=original.replace('save_report','other_tool');
  const result=await inspectSkill({method:edited,materialNames:[],host});
  assert.deepEqual(result.missingInSampleHost,['other_tool']);assert.deepEqual(result.missingMaterials,['checklist.md']);
  assert.equal(result.passed,false);const normal=await inspectSkill({method:original,materialNames:['checklist.md'],host});
  assert.notEqual(normal.methodSha256,result.methodSha256);
  await assert.rejects(inspectSkill({method:original.replace('checklist.md','../../checklist.md'),materialNames:[],host}), /invalid/);
});
test('CLI compare: index/fee units, security vs sector overlap and exact per-input source positions',()=>{
  const run=command('compare.mjs',alpha,beta,start,end);assert.equal(run.status,0,run.stderr);
  const r=JSON.parse(run.stdout);
  assert.deepEqual([r.returns.leftPercent,r.returns.rightPercent,r.returns.value,r.returns.unit],[8,3,5,'percentage-points']);
  assert.equal(r.feeSpread.value,10);assert.equal(r.feeSpread.unit,'annual-bps');
  assert.equal(r.holdingsOverlap.value,8000);assert.equal(r.sectorOverlap.value,9000);
  assert.deepEqual(r.returns.inputs.map(x=>x.source.pointer),['/observations/2026-10-01','/observations/2026-10-31','line 7','line 8']);
  const sector=r.sectorOverlap.inputs.find(x=>x.side==='right' && x.key==='Technology, Hardware');
  assert.equal(sector.source.pointer,'line 11');assert.equal(sector.source.file.name,'beta.csv');
  assert.match(sector.source.file.sha256,/^[a-f\d]{64}$/);
});
test('missing endpoint: do not use a nearby observation; preserve independent facts',async(t)=>{
  const r=await withRight(t,s=>s.replace('observation,2026-10-31,206','observation,2026-10-30,206'));
  assert.equal(r.returns.value,null);assert.deepEqual(r.returns.gaps,['right.series.end']);
  assert.equal(r.returns.inputs.length,3);assert.equal(r.feeSpread.value,10);assert.equal(r.holdingsOverlap.value,8000);
});
test('zero is a measured return, not missing',async(t)=>{
  const r=await withRight(t,s=>s.replace('2026-10-31,206','2026-10-31,200'));assert.equal(r.returns.rightPercent,0);
  assert.equal(r.returns.value,8);
});
test('incomplete weights not normalized; disjoint complete holdings overlap zero',async(t)=>{
  const r=await withRight(t,s=>s.replace('holding,Sample B,6000','holding,Sample B,5999'));assert.equal(r.holdingsOverlap.value,null);
  assert.deepEqual(r.holdingsOverlap.gaps,['right.holdingsBps.complete']);assert.equal(r.sectorOverlap.value,9000);
  const no=await withRight(t,s=>s.replaceAll('holding,Sample','holding,Different'));assert.equal(no.holdingsOverlap.value,0);
});
test('different currency or snapshot date affects only the relevant comparisons',async(t)=>{
  const cur=await withRight(t,s=>s.replace('currency,LAB','currency,OTHER'));assert.equal(cur.returns.status,'incomparable');assert.equal(cur.holdingsOverlap.value,8000);
  const off=await withRight(t,s=>s.replace('asOf,2026-10-31','asOf,2026-11-01'));assert.equal(off.feeSpread.status,'incomparable');assert.equal(off.sectorOverlap.value,null);assert.equal(off.returns.value,5);
});
test('reject invalid ranges, duplicate observations, overweight or malformed CSV',async(t)=>{
  for (const [dateA,dateB] of [['2026-02-30',end],[end,start],[end,end]]) assert.equal(command('compare.mjs',alpha,beta,dateA,dateB).status,1);
  await assert.rejects(withRight(t,s=>s+'observation,2026-10-01,100\n'),/duplicate/);
  await assert.rejects(withRight(t,s=>s.replace('Sample B,6000','Sample B,6001')),/exceed/);
  await assert.rejects(withRight(t,s=>s.replace('"Technology, Hardware"', 'Technology, Hardware')),/3 columns/);
  await assert.rejects(withRight(t,s=>s.replace('206','  ')),/decimal/);
});