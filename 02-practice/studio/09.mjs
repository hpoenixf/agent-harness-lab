import { pageOf } from './01.mjs'
import { A, B } from './02.mjs'
// 两页的单位都是条/次。delta 等于新版 right 减旧版 left。
export function difference(oldPage, newPage) {
  const count = (ref) => {
    const match = /^免费版每次最多导出 ([0-9]+) 条记录。$/.exec(
      ref.text
    )
    // 条数必须是能精确表示的安全整数
    if (!match || !Number.isSafeInteger(Number(match[1])))
      throw Error('不可比较')
    return Number(match[1])
  }
  const left = count(oldPage)
  const right = count(newPage)
  return {
    left,
    right,
    delta: right - left,
    unit: '条/次',
    sources: [oldPage, newPage],
  }
}
// 用同一份 metrics 生成正文 body 和表格文本 csv。
export function exportBoth(metrics) {
  const csv = [
    'old,new,delta,unit',
    [metrics.left, metrics.right, metrics.delta, metrics.unit].join(
      ','
    ),
  ].join('\r\n')
  const body =
    '免费版每次导出上限的差值（新版减旧版）为 ' +
    metrics.delta +
    ' 条。'
  return { csv, body }
}
if (import.meta.main) {
  const metrics = difference(pageOf(A, 4), pageOf(B, 4))
  console.log(exportBoth(metrics).body)
  console.log(exportBoth(metrics).csv)
}
