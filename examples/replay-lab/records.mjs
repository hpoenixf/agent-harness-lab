// 只读公开快照。第一批只有汇总，不从第二批倒推第一批的错误原因。
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const folder = new URL('../../docs/live-runs/2026-10-25/', import.meta.url);
const read = async file => JSON.parse(await readFile(new URL(file, folder), 'utf8'));
const { models, tasks, firstBatch, results } = await read('summary.json');
const records = [];
for (const model of models) {
  for (const [task, question] of Object.entries(tasks)) {
    const file = model + '--' + task + '.json';
    const row = await read(file);
    const summary = results.find(s => s.model === model && s.task === task);
    assert.equal(row.model, model);
    assert.equal(row.task.input, question);
    const starts = row.executionEvents.filter(e => e.type === 'tool-start');
    assert.equal(row.modelExchange.length, summary.requests);
    assert.equal(starts.length, summary.toolCalls);
    records.push({ file, requests: row.modelExchange.length, toolCalls: starts.length,
      semantic: row.delivery.semantic.status });
  }
}
console.log(JSON.stringify({ firstBatch, records }, null, 2));
