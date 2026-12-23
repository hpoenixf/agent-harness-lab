import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import {
  evaluateRun,
} from '../examples/research-workbench/src/evaluation.mjs'
const dir = mkdtempSync(join(tmpdir(), 'fault-'))
try {
  const cli = fileURLToPath(
    new URL(
      '../examples/research-workbench/src/cli.mjs',
      import.meta.url
    )
  )
  // 等命令执行完，再往下查结果
  execFileSync(process.execPath, [cli, 'demo', '--state', dir])
  const before = await evaluateRun(dir)
  const blobs = join(dir, 'artifacts', 'blobs')
  const csv = before.checks.find(
    (check) =>
      check.kind === 'attachment-download' &&
      check.id === 'limits-csv'
  )
  assert.equal(csv.status, 'passed')
  const name = csv.evidence.registeredSha256 + '.bin'
  writeFileSync(join(blobs, name), '这不是原来的表格')
  const after = await evaluateRun(dir)
  assert.equal(before.runId, after.runId)
  assert.equal(before.snapshotSeq, after.snapshotSeq)
  assert.ok(
    before.checks.every((check) => check.status === 'passed')
  )
  assert.deepEqual(
    after.checks
      .filter((check) => check.status === 'failed')
      .map((check) => check.id),
    ['limits-csv']
  )
  assert.equal(after.semantic.status, 'unreviewed')
  console.table(
    after.checks.map((check) => [
      check.kind,
      check.id?.slice(0, 12),
      check.status,
      check.evidence.httpStatus,
    ])
  )
} finally {
  rmSync(dir, { recursive: true })
}
