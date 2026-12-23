import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { render, save, pageOf, readReport } from './01.mjs'
import { A, B, byContents, investigate, moved } from './02.mjs'
import { difference, exportBoth } from './09.mjs'
import {
  createChatGateway,
} from './examples/research-workbench/src/gateway.mjs'
// 同一目录按 id 读回或新建。返回 { reused, report }。
export async function deliver(
  dir,
  id,
  makeGateway,
  library = moved
) {
  if (!/^[a-z][a-z0-9-]{0,50}$/.test(id)) throw Error('bad id')
  const path = join(dir, id + '.json')
  if (existsSync(path))
    return { reused: true, report: readReport(path) }
  const run = await investigate(makeGateway(), 3, library)
  if (run.status !== 'done')
    throw Error('没有足够原文：' + run.status)
  const metrics = difference(
    pageOf(A, 4, library),
    pageOf(B, 4, library)
  )
  const count = 3000
  const { body, csv } = exportBoth(metrics)
  const verdict = count <= metrics.right ? '没超过' : '超过了'
  const limit =
    count +
    ' 条笔记' +
    verdict +
    '新版免费版每次 ' +
    metrics.right +
    ' 条的导出上限。'
  const detail = run.report.sources[1].text
    .split('。')
    .slice(1)
    .join('。')
  const report = {
    ...run.report,
    count,
    metrics,
    csv,
    reads: run.receipts,
    body: limit + detail + body,
  }
  save(dir, id, report)
  return { reused: false, report }
}
if (import.meta.main) {
  const [id = 'final', mode = 'offline'] = process.argv.slice(2)
  const library = structuredClone(moved)
  if (mode === 'missing') library[B].pages.pop()
  if (mode === 'shifted') {
    library[B].version = '2.2'
    library[B].pages.splice(4, 0, '打印设置。')
    library[B].pages[0] = '目录：导出格式见第 6 页。'
  }
  const result = await deliver(
    '.runs/shelf',
    id,
    () =>
      mode === 'live'
        ? createChatGateway({
            baseUrl: process.env.HARNESS_BASE_URL,
            model: process.env.HARNESS_MODEL,
            apiKey: process.env.HARNESS_API_KEY,
            stream: false,
          })
        : byContents(),
    library
  )
  console.log(result.reused ? '读回原件' : '首次写入')
  console.log(render(result.report))
  console.log(result.report.body)
}
