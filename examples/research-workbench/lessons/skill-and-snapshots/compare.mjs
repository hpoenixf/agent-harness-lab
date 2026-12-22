import { readFile } from 'node:fs/promises';
import { basename, extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

function assert(test, message) { if (!test) throw Error(message); }
function validDate(s) {
  assert(typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s + 'T'), 'invalid calendar date: ' + s);
  return s;
}
function number(v, field) {
  assert(typeof v === 'number' && Number.isFinite(v), 'not a finite number: ' + field);
  return v;
}
const groups = { observation: 'observations', holding: 'holdingsBps', sector: 'sectorsBps' };
const metadata = ['asOf', 'shareClass', 'currency', 'indexUnit', 'feeBps'];

// Deliberately a *single-line* CSV profile, including quoted commas, double
// quotes and CRLF. Reject unsupported records instead of shifting columns.
function csvRow(line, no) {
  const fields = []; let i = 0;
  for (;;) {
    let value = '';
    if (line[i] === '"') {
      i++; let closed = false;
      while (i < line.length) {
        const ch = line[i++];
        if (ch !== '"') value += ch;
        else if (line[i] === '"') { value += '"'; i++; }
        else { closed = true; break; }
      }
      assert(closed && (i === line.length || line[i] === ','), 'invalid quoted CSV at line ' + no);
    } else {
      while (i < line.length && line[i] !== ',') { assert(line[i] !== '"', 'invalid CSV at line ' + no); value += line[i++]; }
    }
    fields.push(value);
    if (i === line.length) break;
    i++;
  }
  assert(fields.length === 3, 'expected 3 columns at line ' + no);
  return fields;
}
function fromCsv(text, pointers) {
  const [header, ...lines] = text.replace(/\r\n/g, '\n').trimEnd().split('\n');
  assert(header === 'kind,key,value', 'expected CSV header kind,key,value');
  const data = Object.create(null);
  for (const name of Object.values(groups)) data[name] = Object.create(null);
  for (const [index, line] of lines.entries()) {
    const no = index + 2;
    const [kind, key, token] = csvRow(line, no);
    assert(key.length > 0 && token.length > 0, 'empty CSV field at line ' + no);
    const group = groups[kind];
    assert((kind === 'meta' && metadata.includes(key)) || Object.hasOwn(groups, kind), 'invalid record kind/key at line ' + no);
    const target = kind === 'meta' ? data : data[group];
    assert(!Object.hasOwn(target, key), 'duplicate record at line ' + no);
    const numeric = kind !== 'meta' || key === 'feeBps';
    if (numeric) assert(/^-?(0|[1-9]\d*)(\.\d+)?$/.test(token), 'invalid decimal at line ' + no);
    target[key] = numeric ? Number(token) : token;
    pointers.set(JSON.stringify(kind === 'meta' ? [key] : [group, key]), 'line ' + no);
  }
  return data;
}

export async function readSnapshot(path) {
  const bytes = await readFile(path); const name = basename(path); const ext = extname(name).toLowerCase();
  assert(ext === '.csv' || ext === '.json', 'expected .csv or .json');
  const pointers = new Map();
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  const raw = ext === '.csv' ? fromCsv(text, pointers) : JSON.parse(text);
  assert(raw && typeof raw === 'object' && !Array.isArray(raw), 'expected snapshot object');
  for (const key of ['shareClass', 'currency', 'indexUnit']) assert(typeof raw[key] === 'string' && raw[key].trim(), 'missing metadata: ' + key);
  validDate(raw.asOf);
  if (raw.feeBps != null) assert(Number.isSafeInteger(raw.feeBps) && raw.feeBps >= 0, 'invalid feeBps');
  for (const k of Object.values(groups)) {
    if (raw[k] == null) continue;
    assert(typeof raw[k] === 'object' && !Array.isArray(raw[k]), 'invalid series ' + k);
    let total = 0;
    for (const [key, v] of Object.entries(raw[k])) {
      assert(key.trim(), 'empty field name: ' + k); number(v, k);
      if (k === 'observations') { validDate(key); assert(v > 0 && key <= raw.asOf, 'invalid index observation'); }
      else { assert(Number.isSafeInteger(v) && v >= 0, 'invalid allocation'); total += v; }
    }
    if (k !== 'observations') assert(total <= 10000, 'weights exceed 10000 bps');
  }
  const file = { name, sha256: createHash('sha256').update(bytes).digest('hex') };
  const ref = (...parts) => ({ file, pointer: ext === '.csv' ? pointers.get(JSON.stringify(parts)) : '/' + parts.map(v => v.replaceAll('~','~0').replaceAll('/','~1')).join('/') });
  return { raw, file, ref };
}

const missing = gaps => ({ status: 'missing', value: null, gaps });
const incompatible = reason => ({ status: 'incomparable', value: null, reason });
const rounded = n => Number(n.toFixed(10));
function returns(a, b, start, end) {
  const gaps = [], inputs = [];
  for (const [label, s] of [['left',a],['right',b]]) {
    for (const [bound, date] of [['start',start],['end',end]]) {
      const value = s.raw.observations?.[date];
      if (value == null) gaps.push(label + '.series.' + bound);
      else inputs.push({ side:label,date,value,unit:s.raw.indexUnit,source:s.ref('observations',date) });
    }
  }
  if (gaps.length) return { ...missing(gaps), inputs };
  if (a.raw.currency !== b.raw.currency || a.raw.indexUnit !== 'total-return-index' || b.raw.indexUnit !== a.raw.indexUnit) return { ...incompatible('mismatched currency or index basis'), inputs };
  const pct = (s) => (s.raw.observations[end] / s.raw.observations[start] - 1) * 100;
  return { status:'ok',value:rounded(pct(a)-pct(b)),unit:'percentage-points',leftPercent:rounded(pct(a)),rightPercent:rounded(pct(b)),inputs };
}
function fee(a,b) {
  const gaps = [],inputs=[];
  for (const [label,s] of [['left',a],['right',b]]) {
    if (s.raw.feeBps == null) gaps.push(label+'.feeBps');
    else inputs.push({ side:label,value:s.raw.feeBps,unit:'annual-bps',source:s.ref('feeBps') });
  }
  if (gaps.length) return { ...missing(gaps),inputs };
  if (a.raw.asOf !== b.raw.asOf) return { ...incompatible('snapshot dates differ'),inputs };
  return { status:'ok',value:a.raw.feeBps-b.raw.feeBps,unit:'annual-bps',inputs };
}
function overlap(a,b,field) {
  const gaps=[],inputs=[];
  for (const [label,s] of [['left',a],['right',b]]) {
    const entries=Object.entries(s.raw[field] ?? {});
    if (entries.reduce((n,[,v])=>n+v,0)!==10000) gaps.push(label+'.'+field+'.complete');
    inputs.push(...entries.map(([key,value])=>({ side:label,key,value,unit:'bps',source:s.ref(field,key) })));
  }
  if (gaps.length) return { ...missing(gaps),inputs };
  if (a.raw.asOf !== b.raw.asOf) return { ...incompatible('snapshot dates differ'),inputs };
  const left = Object.entries(a.raw[field]);
  return { status:'ok',value:left.reduce((sum,[key,v])=>sum+Math.min(v,Object.hasOwn(b.raw[field],key)?b.raw[field][key]:0),0),unit:'bps',inputs };
}
export async function compare({left,right,start,end}) {
  validDate(start);validDate(end);assert(start < end, 'require start before end');
  const [a,b] = await Promise.all([readSnapshot(left),readSnapshot(right)]);
  const identity=s=>({file:s.file,shareClass:s.raw.shareClass,currency:s.raw.currency,asOf:s.raw.asOf,indexUnit:s.raw.indexUnit});
  return { start,end,left:identity(a),right:identity(b),returns:returns(a,b,start,end),feeSpread:fee(a,b),holdingsOverlap:overlap(a,b,'holdingsBps'),sectorOverlap:overlap(a,b,'sectorsBps') };
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const [left,right,start,end,...rest] = process.argv.slice(2);
    assert(left && right && start && end && !rest.length,'usage: node compare.mjs LEFT RIGHT START END');
    console.log(JSON.stringify(await compare({left,right,start,end}),null,2));
  } catch(e) { console.error(e.message); process.exitCode=1; }
}
