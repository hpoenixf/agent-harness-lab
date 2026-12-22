// Portable handoff for the local, synthetic Document Desk only. Not a publication system.
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, mkdir, open, readdir, rmdir, unlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { documents } from '../document-desk/src/desk.mjs';

const hash = b => createHash('sha256').update(b).digest('hex');
const json = o => Buffer.from(JSON.stringify(o,null,2)+'\n');
const names = ['citations.json','manifest.json','report.md'];
const check = (v,m) => { if(!v) throw new Error(m); };
async function dir(p){check((await lstat(p)).isDirectory(),'Expected a directory, not a symbolic link');}
async function regular(path,limit) {
  const fd=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try {
    const stat=await fd.stat();check(stat.isFile() && stat.size<=limit,'Expected a bounded regular file');
    const buf=await fd.readFile();check(buf.length===stat.size && buf.length<=limit,'File changed during read');
    return buf;
  } finally {await fd.close();}
}

/** Export only already-saved publications and public source windows. Body is never redacted. */
export async function exportBundle(state,dest) {
  await dir(state);
  const journal=(await regular(join(state,'run.jsonl'),4*1024*1024)).toString('utf8').trimEnd();
  const ev=journal.split('\n').map(line=>JSON.parse(line)).findLast(e=>e.type==='tool_returned' && e.receipt?.status==='ok' && e.receipt?.publication);
  check(ev && typeof ev.callId==='string' && /^[a-z][a-z0-9-]{0,63}$/.test(ev.callId),'No saved publication');
  const pub=ev.receipt.publication;
  check(typeof pub.body==='string' && Array.isArray(pub.citations) && pub.citations.length<=512,'Invalid publication');
  const srcDir=join(state,'artifacts',ev.callId);
  await dir(join(state,'artifacts'));await dir(srcDir);
  const saved=await regular(join(srcDir,'report.md'),2*1024*1024);
  check(pub.attachment?.path==='artifacts/'+ev.callId+'/report.md' && hash(saved)===pub.attachment.sha256,'Stored report does not match its receipt');
  const exported=[],seen=new Set();
  for(const [index,c] of pub.citations.entries()) {
    check(c && c.number===index+1 && !seen.has(c.number),'Invalid citation numbering');seen.add(c.number);
    const s=c.source, doc=s && Object.hasOwn(documents,s.documentId) ? documents[s.documentId] : undefined;
    if(c.status!=='available' || !doc || !Number.isSafeInteger(s.page) || s.page<1) continue;
    const text=doc.pages[s.page-1];
    if(typeof text!=='string' || s.title!==doc.title || s.version!==doc.version ||
        s.id!==s.documentId+':p'+s.page+':'+hash(text).slice(0,12)) continue;
    exported.push({number:c.number,documentId:s.documentId,title:doc.title,version:doc.version,page:s.page,text});
  }
  const body=Buffer.from(pub.body,'utf8'),citations=json({schema:'lab-citations@1',items:exported,omitted:pub.citations.length-exported.length});
  const files={'report.md':body,'citations.json':citations};
  const manifest=json({schema:'lab-bundle@1',files:Object.fromEntries(Object.entries(files).map(([name,bytes])=>[name,{bytes:bytes.length,sha256:hash(bytes)}]))});
  await mkdir(dest,{mode:0o700}); // deliberate EEXIST even for a pre-existing empty directory
  const made=[];
  try {
    for(const [name,data] of Object.entries({...files,'manifest.json':manifest})){
      const h=await open(join(dest,name),'wx',0o600);made.push(name);
      try {await h.writeFile(data);await h.sync();} finally {await h.close();}
    }
  } catch(e) {
    for (const n of made) await unlink(join(dest,n)).catch(()=>{});
    await rmdir(dest).catch(()=>{});throw e;
  }
  return {manifestSha256:hash(manifest),citations:exported.length,omitted:pub.citations.length-exported.length};
}

export async function verifyBundle(directory,expected) {
  check(typeof expected==='string' && /^[a-f0-9]{64}$/.test(expected),'Pass the original detached SHA-256 from export');
  await dir(directory);
  const entries=(await readdir(directory)).sort();
  check(JSON.stringify(entries)===JSON.stringify(names),'Expected exactly the three exported files');
  const raw=await regular(join(directory,'manifest.json'),32768);
  check(hash(raw)===expected,'Manifest digest mismatch');
  const m=JSON.parse(raw);
  check(m.schema==='lab-bundle@1' && m.files && Object.keys(m.files).sort().join(',')==='citations.json,report.md','Unexpected manifest');
  for(const name of ['report.md','citations.json']) {
    const b=await regular(join(directory,name),2*1024*1024), entry=m.files[name];
    check(entry && b.length===entry.bytes && hash(b)===entry.sha256,name+' does not match manifest');
  }
  return {verified:true,files:3,manifestSha256:expected,semanticQuality:'unreviewed'};
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
 const [action,...args]=process.argv.slice(2);
 (async()=>{
   if(args.length!==2||!['export','verify'].includes(action))throw new Error('Usage: bundle.mjs export DESK_STATE NEW_DIR | verify COPIED_DIR ORIGINAL_MANIFEST_SHA256');
   console.log(JSON.stringify(await (action==='export'?exportBundle(...args):verifyBundle(...args)),null,2));
 })().catch(e=>{console.error(e.message);process.exitCode=1});
}
