import test from 'node:test';
import assert from 'node:assert/strict';
import { appendFile, cp, mkdtemp, readFile, rm, symlink, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { batch,grade,reportReplay,wrongPageCopy,main as scoreCLI } from '../../replay-lab/score.mjs';
import { exportBundle,verifyBundle } from '../../replay-lab/bundle.mjs';
import { openDesk,scriptedGateway } from '../src/desk.mjs';

async function workspace(t) {
 const path=await mkdtemp(join(tmpdir(),'lab-reader-fixture-'));t.after(()=>rm(path,{recursive:true,force:true}));return path;
}
test('six-row denominator includes missing; completed but vetoed is not a pass',()=>{
 const {cases,metrics}=grade(batch.roster,batch.results);
 assert.deepEqual(cases.map(c=>[c.state,c.judgment,c.fraction]),[['completed','pass',1],['completed','fail',0],['completed','blocked',1],['failed','unscored',null],['pending','unscored',null],['missing','unscored',null]]);
 assert.deepEqual(metrics,{passAll:{numerator:1,denominator:6},passCompleted:{numerator:1,denominator:3},meanCompleted:2/3,blocked:1});
 const updated=grade(batch.roster,batch.results.map(r=>r.id==='estimate'?{...r,answer:'预计导出 40 条。'}:r));
 assert.equal(updated.metrics.passAll.numerator,2);assert.equal(updated.metrics.blocked,0);
 assert.equal(updated.metrics.meanCompleted,metrics.meanCompleted);
 assert.equal(updated.metrics.passCompleted.denominator,3);
});
test('duplicate and undeclared results are not extra wins; empty completion mean is unknown',()=>{
 assert.throws(()=>grade(batch.roster,[batch.results[0],batch.results[0]]),/duplicate/);
 assert.throws(()=>grade(batch.roster,[{id:'ghost',state:'completed',answer:'x'}]),/Unknown/);
 assert.equal(grade(batch.roster,[]).metrics.meanCompleted,null);
});
test('real saved Document Desk output and single changed footnote separate under rubric v2 only',async t=>{
 const root=await workspace(t);const desk=await openDesk(root);await desk.drive(scriptedGateway());
 const report=join(root,'artifacts','save-report','report.md');const original=await readFile(report,'utf8');
 assert.match(wrongPageCopy(original),/产品手册 B（2.0），第 1 页/);
 const r=reportReplay(original);assert.equal(r.v1.original.judgment,'pass');assert.equal(r.v1.wrongPage.judgment,'pass');
 assert.equal(r.v2.original.points,2);assert.equal(r.v2.wrongPage.points,1);assert.equal(r.v2.wrongPage.judgment,'fail');
 assert.equal(r.v1.reordered.points,0);assert.equal(r.v2.reordered.points,1);
 assert.equal(await readFile(report,'utf8'),original);assert.throws(()=>reportReplay('other report'),/unchanged/);
});
test('export requires a saved receipt, exports only known sources without renumbering, preserves literal body',async t=>{
 const root=await workspace(t),state=join(root,'run'),dest=join(root,'bundle'),copy=join(root,'copy');
 const desk=await openDesk(state);await assert.rejects(exportBundle(state,dest),/publication/);
 const read=await desk.perform({id:'read-b',name:'read_page',args:{documentId:'manual-b-v2',page:2}});
 const body='记录的是正文，不是脚注。\n## 来源\n此标题以下仍是作者正文。\n';
 await desk.perform({id:'save-report',name:'publish_report',args:{body,sourceIds:['private-source-file',read.source.id,'https://example.invalid/ref?example_token=SYNTHETIC_ONLY']}});
 const receipt=await exportBundle(state,dest);assert.equal(receipt.omitted,2);assert.equal(receipt.citations,1);
 await assert.rejects(exportBundle(state,dest),e=>e.code==='EEXIST');await cp(dest,copy,{recursive:true});
 await rm(state,{recursive:true});const check=await verifyBundle(copy,receipt.manifestSha256);assert.equal(check.verified,true);
 assert.equal(await readFile(join(copy,'report.md'),'utf8'),body);
 const saved=await readFile(join(copy,'citations.json'),'utf8');assert.deepEqual(JSON.parse(saved).items.map(i=>i.number),[2]);
 assert.ok(!saved.includes('private-source')&&!saved.includes('example_token')&&!saved.includes('SYNTHETIC_ONLY'));
 for(const file of ['report.md','citations.json','manifest.json']){
  const p=join(copy,file),old=await readFile(p);await appendFile(p,' ');
  await assert.rejects(verifyBundle(copy,receipt.manifestSha256));await writeFile(p,old);
 }
 await unlink(join(copy,'report.md'));await symlink(join(dest,'report.md'),join(copy,'report.md'));
 await assert.rejects(verifyBundle(copy,receipt.manifestSha256));assert.equal((await verifyBundle(dest,receipt.manifestSha256)).verified,true);
});

test('separate editable JSON inputs match built-in demo; persisted wrong-page clone preserves original and line endings',async t=>{
 const root=await workspace(t);await (await openDesk(root)).drive(scriptedGateway());
 const path=join(root,'artifacts','save-report','report.md'),target=join(root,'my-wrong-page.md'),orig=await readFile(path,'utf8');
 const crlf=orig.replaceAll('\n','\r\n');assert.equal(wrongPageCopy(crlf).split('\r\n').length,crlf.split('\r\n').length);
 await scoreCLI(['make-wrong-page',path,target]);const err=await readFile(target,'utf8');
 assert.equal(err,wrongPageCopy(orig));assert.equal((await readFile(path,'utf8')),orig);
 await assert.rejects(scoreCLI(['make-wrong-page',path,target]),e=>e.code==='EEXIST');
 await assert.rejects(scoreCLI(['make-wrong-page',path,path]),e=>e.code==='EEXIST');
 assert.equal(reportReplay(orig,err).v2.wrongPage.judgment,'fail');
 assert.throws(()=>reportReplay(orig,err+'unrelated edit'),/single teaching footnote/);
 const readJSON=async name=>JSON.parse(await readFile(new URL('../../replay-lab/fixtures/'+name,import.meta.url),'utf8'));
 assert.deepEqual(grade(await readJSON('roster.json'),await readJSON('answers.json')),grade(batch.roster,batch.results));
});
