import { pageOf } from './01.mjs'
import { B } from './02.mjs'
// 传入故障名，返回选页 requested、实读 actual 和引用 cited 等字段。
export function trace(fault = 'none') {
  const requested = fault === 'select' ? 1 : 2
  const receipt = pageOf(B, fault === 'read' ? 1 : requested)
  const cited = fault === 'publish' ? 1 : receipt.page
  return {
    run: 'review-' + fault,
    turn: 1,
    call: 'read-b',
    book: B,
    version: receipt.version,
    requested,
    actual: receipt.page,
    cited,
    answer: '新版支持导出 PDF。',
  }
}
// 核对一行记录，返回可疑环节或核对结果。
export function review(row) {
  if (row.requested !== row.actual) return '读取'
  if (row.actual !== row.cited) return '保存'
  const ref = pageOf(row.book, row.cited)
  if (ref.version !== row.version) return '版本不可用'
  if (!ref.text.includes('支持 Markdown 和 PDF。'))
    return '选页待查'
  return '这条引用可核对'
}
if (import.meta.main) {
  console.table(
    ['none', 'select', 'read', 'publish'].map((fault) => {
      const record = trace(fault)
      return { ...record, verdict: review(record) }
    })
  )
}
