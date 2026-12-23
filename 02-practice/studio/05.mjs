import {
  manuals,
} from './examples/research-workbench/fixtures/manuals.mjs'
import { pageOf } from './01.mjs'
// 把资料库逐页展开，每项保留原文和出处。
export function buildIndex(library = manuals) {
  // 把每本书的页面合成一个数组
  return Object.keys(library).flatMap((book) =>
    library[book].pages.map((_, index) =>
      pageOf(book, index + 1, library)
    )
  )
}
// 按命中的词数降序取前 count 页，分数相同则保留原顺序。
export function search(index, terms, count = 3) {
  return index
    .map((ref) => ({
      ref,
      score: terms.filter((term) => term && ref.text.includes(term))
        .length,
    }))
    .filter((hit) => hit.score > 0)
    .sort((first, second) => second.score - first.score)
    .slice(0, count)
    .map((hit) => hit.ref)
}
// 先留出 reserve。放不下的页只返回出处，仍继续尝试后面的页。
export function fit(refs, budget, reserve) {
  if (reserve > budget || reserve < 0)
    throw Error('invalid reserve')
  let left = budget - reserve
  return refs.map(({ book, version, page, text }) => {
    // 按码点计数，和字节数不同
    const length = Array.from(text).length
    if (length > left) return { book, version, page }
    left -= length
    return { book, version, page, text }
  })
}
// 按书号和页码取回原文。版本不符时拒绝返回文字。
export function reopen(ref, library = manuals) {
  const source = pageOf(ref.book, ref.page, library)
  if (source.version !== ref.version)
    throw Error('version unavailable')
  return source.text
}
if (import.meta.main) {
  const refs = search(buildIndex(), ['免费版', '离线', '编辑'])
  console.table(fit(refs, 60, 20))
  console.log(reopen(refs[1]))
}
