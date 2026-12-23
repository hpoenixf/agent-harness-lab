import assert from 'node:assert/strict'
import {
  mkdtempSync,
  rmSync,
  writeFileSync,
  readFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { deliver } from '../12.mjs'
import { B, byContents, moved } from '../02.mjs'
const dir = mkdtempSync(join(tmpdir(), 'handover-'))
const stop = () => {
  throw Error('不应重新调用')
}
const make = () => byContents()
try {
  const first = await deliver(dir, 'sheet', make)
  const library = structuredClone(moved)
  library[B].version = '2.3'
  library[B].pages[3] = '免费版每次最多导出 8000 条记录。'
  const prior = await deliver(dir, 'sheet', stop, library)
  const next = await deliver(dir, 'revised', make, library)
  const editions = [first, prior, next].map(
    ({ reused, report: report }) => [
      reused,
      report.sources[1].version,
      report.metrics.delta,
    ]
  )
  console.table(editions)
  assert.deepEqual(editions, [
    [false, '2.1', 4000],
    [true, '2.1', 4000],
    [false, '2.3', 7000],
  ])
  const broken = join(dir, 'short.json')
  writeFileSync(broken, '{"summary":')
  await assert.rejects(deliver(dir, 'short', stop), SyntaxError)
  assert.equal(readFileSync(broken, 'utf8'), '{"summary":')
} finally {
  rmSync(dir, { recursive: true })
}
