import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const run = (cwd, script, ...args) => execFileSync(
  process.execPath, [join(root, script), ...args], { cwd, encoding: 'utf8' }
);

test('最后一次模型调用可以回答，但不能派发新读取', () => {
  const sample = readFileSync(join(root, 'mini-loop.mjs'), 'utf8')
    .replace('const order = [1, 2]', 'const order = [1, 3, 2]')
    .replace('function read(page) {', 'function read(page) { console.log("read", page);');
  const ask = code => execFileSync(process.execPath, ['--input-type=module'], {
    input: code, cwd: root, encoding: 'utf8'
  });
  const stopped = ask(sample);
  assert.deepEqual(stopped.match(/^read .+$/gm), ['read 1', 'read 3']);
  assert.match(stopped, /未读第 2 页/);
  const answered = ask(sample.replace('const maxCalls = 3', 'const maxCalls = 4'));
  assert.deepEqual(answered.match(/^read .+$/gm), ['read 1', 'read 3', 'read 2']);
  assert.match(answered, /没有。依据是第 2 页/);
});

test('随书向量与原文一致，断网问题首先命中第 3 页', () => {
  assert.match(run(root, 'vector-lab/search.mjs'), /提问 没网能改吗\r?\n关键词 .*\r?\n向量 第 3 页/);
});

test('换页和改数字练习分别核对来源、交付和增量', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'lab-book-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  run(cwd, 'check-evidence.mjs');
  run(cwd, 'check-mixed.mjs');
  const wrong = join(cwd, 'wrong');
  run(cwd, 'wrong-report.mjs', wrong);
  const result = JSON.parse(run(cwd, 'read-dossier.mjs', wrong));
  assert.equal(result.delivery, '10/10');
  assert.deepEqual(result.delta, { expected: 4000, written: 5000, equal: false });
});
