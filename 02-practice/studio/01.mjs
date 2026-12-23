import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import {
  manuals,
} from './examples/research-workbench/fixtures/manuals.mjs'

// 页码从 1 起算，返回 book、version、title、page 和 text。
export function pageOf(book, page, library = manuals) {
  // 只查这份资料库自己的书号
  if (!Object.hasOwn(library, book)) throw Error('unknown book')
  const { title, version, pages } = library[book]
  if (!Number.isInteger(page) || page < 1 || page > pages.length) {
    throw Error('page missing')
  }
  const text = pages[page - 1]
  if (!text) {
    throw Error('page missing')
  }
  return { book, version, title, page, text }
}

// 旧页在前。返回 summary 和按原顺序排列的 sources。
export function compare(oldPage, newPage) {
  const formats = (ref) => {
    const clause = ref.text.match(/^导出：(仅)?支持([^。]+)。/)
    if (!clause) throw Error('需要导出说明')
    return {
      only: clause[1] === '仅',
      list: clause[2].trim().split(/ 和 /),
    }
  }
  const old = formats(oldPage)
  const current = formats(newPage)
  const added = current.list.filter(
    (format) => !old.list.includes(format)
  )
  const summary =
    old.only && added.length
      ? '新版增加了 ' + added.join('、') + ' 导出。'
      : '仅凭两段说明，无法确认有新增格式。'
  return { summary, sources: [oldPage, newPage] }
}

// 在 dir 新建 id.json。同名文件已存在时抛出 EEXIST。
export function save(dir, id, report) {
  if (!/^[a-z][a-z0-9-]{0,50}$/.test(id)) throw Error('bad id')
  // 缺哪一级目录就建哪一级
  mkdirSync(dir, { recursive: true })
  writeFileSync(
    join(dir, id + '.json'),
    // 每层缩进两格，方便打开文件看
    JSON.stringify(report, null, 2),
    // 只建新文件，同名就报错
    { flag: 'wx' }
  )
}

// 把报告的 summary 和 sources 排成一段带编号的文字。
export function render({ summary, sources }) {
  const refs = sources.map(
    (source, index) =>
      '[' +
      (index + 1) +
      '] ' +
      source.title +
      ' ' +
      source.version +
      ' 第 ' +
      source.page +
      ' 页　' +
      source.text
  )
  return [summary, ...refs].join('\n')
}

// 从路径读回 JSON。只解析文件，不重新核对引文。
export function readReport(path) {
  const text = readFileSync(path, 'utf8')
  return JSON.parse(text)
}

// 直接运行才进来，导入时跳过
if (import.meta.main) {
  // 跳过 Node 和脚本的路径
  const [action, path] = process.argv.slice(2)
  if (action === 'read') console.log(render(readReport(path)))
  else {
    const report = compare(
      pageOf('manual-a-v1', 2),
      pageOf('manual-b-v2', 2)
    )
    save('.runs', 'first', report)
    console.log(render(report))
  }
}
