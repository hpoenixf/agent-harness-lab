import assert from 'node:assert/strict'
import { A, B, moved, investigate, byContents } from '../02.mjs'
for (const target of [5, 6, null, '五', 2]) {
  // 深拷贝一份，改副本不影响原件
  const library = structuredClone(moved)
  if (target === 6) {
    library[B].pages.splice(4, 0, '打印设置。')
    library[B].version = '2.2'
  }
  library[B].pages[0] =
    target === null
      ? '目录修订中。'
      : '目录：导出格式见第 ' + target + ' 页。'
  const run = await investigate(byContents(), 3, library)
  const ref = run.report?.sources[1]
  const trace = run.receipts.map(
    (receipt) =>
      receipt.turn + '/' + receipt.call + '/' + receipt.page
  )
  console.log(
    run.status,
    trace,
    ref
      ? ref.version + ' 第 ' + ref.page + ' 页'
      : library[B].pages[0]
  )
  const found = target === 5 || target === 6
  assert.equal(run.status, found ? 'done' : 'missing')
  const pages = Number.isInteger(target) ? [2, 1, target] : [2, 1]
  assert.deepEqual(
    run.receipts.map((receipt) => receipt.page),
    pages
  )
  if (found) {
    assert.equal(run.report.summary, '新版增加了 PDF 导出。')
    assert.equal(ref.version, target === 5 ? '2.1' : '2.2')
    assert.equal(ref.page, target)
  }
}
