import test from 'node:test';
import assert from 'node:assert/strict';
import { supportsNodeVersion } from '../scripts/node-version.mjs';

test('允许达到下限的正式版，不把复现版本当作最低要求', () => {
  for (const version of ['v22.13.0', '22.24.0', '23.4.0', '24.0.0', '25.9.0', '26.0.0', '26.11.1', '27.0.0'])
    assert.ok(supportsNodeVersion(version), version);
});
test('拒绝仍需 SQLite 实验参数的版本和预发布版本', () => {
  for (const version of ['20.19.0', '23.3.0', 'v22.12.9', 'v26.11.1-rc.1', 'unknown'])
    assert.equal(supportsNodeVersion(version), false, version);
});
