import test from 'node:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
test('两份交付在新进程中按各自编号取回', () => {
  const dir = mkdtempSync(join(tmpdir(), 'two-reports-'))
  try {
    const file = fileURLToPath(
      new URL('./plan.mjs', import.meta.url)
    )
    const go = (...args) =>
      // 等子进程结束，取回输出和退出码
      spawnSync(process.execPath, [file, ...args], {
        cwd: dir,
        encoding: 'utf8',
      })
    const original = go('new', 'first', '14:00')
    const revised = go('new', 'later', '14:15')
    assert.equal(original.status, 0)
    assert.equal(revised.status, 0)
    assert.match(original.stdout, /正式排练 120 分钟/)
    assert.match(revised.stdout, /正式排练 105 分钟/)
    assert.match(original.stdout, /重叠 15 分钟/)
    assert.match(revised.stdout, /重叠 0 分钟/)
    assert.notEqual(go('new', 'first', '14:30').status, 0)
    assert.notEqual(go('open', 'missing').status, 0)
    for (const [id, created] of [
      ['first', original],
      ['later', revised],
    ]) {
      const report = JSON.parse(
        readFileSync(join(dir, '.runs/theatre', id + '.json'))
      )
      assert.equal(go('open', id).stdout, created.stdout)
      assert.equal(report.body + '\n', created.stdout)
      const check = report.findings.find(
        (finding) => finding.name === '设备检查'
      )
      const notice = report.sources[check.source - 1]
      const hours = report.sources[check.also - 1]
      assert.equal(notice.date, report.question.date)
      assert.equal(notice.hall, report.question.hall)
      assert.match(notice.text, /12:00 至 14:00/)
      assert.equal(hours.page, 2)
      assert.equal(hours.id, report.edition.id)
      assert.match(hours.text, /15 分钟准备/)
    }
  } finally {
    rmSync(dir, { recursive: true })
  }
})
