import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { observeRun } from './examples/research-workbench/src/observability.mjs';
import { evaluateRun } from './examples/research-workbench/src/evaluation.mjs';

const directory = process.argv[2];
assert.ok(directory, '请指定已经创建的教学状态目录');
const read = async (...parts) =>
  JSON.parse(await readFile(join(directory, ...parts), 'utf8'));
const obs = await observeRun(directory);
const delivery = await evaluateRun(directory);
assert.equal(obs.runId, delivery.runId);
const state = await read('publications', 'state.json');
const reports = Object.values(state.publications)
  .flatMap(item => item.revisions)
  .filter(item => item.id === 'comparison' && item.revision === 1);
assert.equal(reports.length, 1);
const [report] = reports;
const csv = report.attachments.find(x => x.artifact?.id === 'limits-csv');
assert.ok(csv, '缺少本练习需要的 CSV 附件');
const csvText = await readFile(join(directory, 'artifacts', 'blobs',
  csv.artifact.sha256 + '.bin'), 'utf8');
const csvLine = csvText.trimEnd().split('\n').slice(1).join('; ');
const cap = async (slot, doc) => {
  const { source } = report.citations.find(item => item.number === slot);
  assert.equal(source.documentId, doc);
  assert.equal(source.page, 4);
  const page = await read('sources', source.id + '.json');
  const m = page.text.match(/每次最多导出 (\d+) 条记录/);
  assert.ok(m, '原页不符合这道教学题的格式，需人工核对');
  return Number(m[1]);
};
const a = await cap(2, 'manual-a-v1');
const b = await cap(4, 'manual-b-v2');
const said = report.body.match(/增加 (\d+) 条/);
assert.ok(said, '正文没按本练习的写法提供差值，需人工核对');
const publicationChecks = delivery.checks.filter(item => item.kind === 'report');
const sourceChecks = delivery.checks.filter(item => item.kind === 'original-window');
assert.ok(delivery.checks.some(item => item.kind === 'attachment-download'
  && item.id === 'limits-csv' && item.status === 'passed'));
assert.equal(publicationChecks.length, 1);
assert.equal(sourceChecks.length, 4);
assert.ok([...publicationChecks, ...sourceChecks].every(item => item.status === 'passed'));
const log = obs.timeline.filter(item => item.name === 'publish_report');
console.log(JSON.stringify({
  run: obs.runId, revision: report.revision, runState: obs.state,
  snapshotSeq: delivery.snapshotSeq, savedOperations: Object.keys(state.operations).length, csvLine,
  delivery: delivery.checks.filter(x => x.status === 'passed').length
    + '/' + delivery.checks.length,
  delta: { expected: b - a, written: Number(said[1]), equal: b - a === Number(said[1]) },
  requests: obs.requests.recorded, returned: obs.requests.returned,
  usageUnknown: obs.usage.unknownRequests, totalTokens: obs.usage.totalTokens,
  cost: obs.cost.status, dispatchUnknown: obs.tools.dispatchUnknown,
  publishTrail: log.map(x => x.type),
}, null, 2));
