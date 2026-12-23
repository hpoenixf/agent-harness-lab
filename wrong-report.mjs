import assert from 'node:assert/strict';
import { lstat } from 'node:fs/promises';
import {
  createFixtureGateway, runWorkbench,
} from './examples/research-workbench/src/workbench.mjs';

const directory = process.argv[2];
assert.ok(directory, '请指定全新的教学状态目录');
await assert.rejects(lstat(directory), { code: 'ENOENT' });
const fixture = createFixtureGateway();
const next = fixture.next.bind(fixture);
fixture.next = async input => {
  const decision = await next(input);
  for (const call of decision.calls) {
    if (call.name !== 'publish_report') continue;
    assert.ok(call.args.body.includes('增加 4000 条'));
    call.args.body = call.args.body.replace('增加 4000 条', '增加 5000 条');
  }
  return decision;
};
const result = await runWorkbench({ directory, gateway: fixture });
assert.equal(result.status, 'completed');
