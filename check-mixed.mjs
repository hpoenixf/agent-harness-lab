import { mkdir, mkdtemp, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { openDesk, scriptedGateway } from './examples/document-desk/src/desk.mjs';

await mkdir('.runs', { recursive: true });
const root = await mkdtemp('.runs/evidence-');

async function run(label, requestedPages) {
  const directory = join(root, label);
  const desk = await openDesk(directory);
  const scripted = scriptedGateway();
  const gateway = {
    async next(input) {
      const result = await scripted.next(input);
      return {
        ...result,
        calls: result.calls.map(call => call.name === 'read_page' ? {
          ...call,
          args: { ...call.args, page: requestedPages[call.args.documentId] },
        } : call),
      };
    },
  };
  await desk.drive(gateway);

  const lines = await readFile(join(directory, 'run.jsonl'), 'utf8');
  const events = lines.trim().split('\n').map(line => JSON.parse(line));
  const receipts = events.filter(event => event.type === 'tool_returned');
  const reads = receipts.filter(event => event.receipt.source);
  const save = receipts.find(event => event.callId === 'save-report');
  const publication = JSON.parse(await readFile(
    join(directory, 'artifacts/save-report/publication.json'), 'utf8',
  ));
  const report = await readFile(join(directory, publication.attachment.path), 'utf8');

  assert.equal(reads.length, 2);
  assert.equal(save.receipt.status, 'ok');
  assert.deepEqual(save.receipt.publication, publication);
  assert.ok(report.startsWith(publication.body));
  assert.equal(publication.citations.length, 2);
  assert.deepEqual(publication.citations.map(item => item.source.id),
    reads.map(event => event.receipt.source.id));

  console.log('\n目录:', directory);
  for (const event of reads) {
    const proposed = events.find(item =>
      item.type === 'tool_dispatched' && item.call.id === event.callId);
    const { source, text, status } = event.receipt;
    assert.equal(status, 'ok');
    assert.equal(proposed.call.args.documentId, source.documentId);
    assert.equal(proposed.call.args.page, source.page);
    console.log(event.callId, status, source.documentId, source.page, text);
  }
  console.log('下载文件:', publication.attachment.path);
  console.log('引用:', publication.citations.map(item => item.source.page));
  console.log('正文中的判断:', publication.body.split('\n')
    .find(line => line.includes('新增 PDF')));
  return { pages: reads.map(event => event.receipt.source.page),
    passages: reads.map(event => event.receipt.text), report };
}

const versionA = 'manual-a-v1';
const versionB = 'manual-b-v2';
const baseline = await run('baseline', { [versionA]: 2, [versionB]: 2 });
const wrong = await run('mixed', { [versionA]: 2, [versionB]: 1 });
const repaired = await run('repaired', { [versionA]: 2, [versionB]: 2 });

assert.deepEqual(baseline.pages, [2, 2]);
assert.deepEqual(wrong.pages, [2, 1]);
assert.deepEqual(repaired.pages, [2, 2]);
assert.ok(wrong.passages[0].includes('导出') && !wrong.passages[1].includes('导出'));
assert.equal(repaired.report, baseline.report);
