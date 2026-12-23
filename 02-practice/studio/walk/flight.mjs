import { buildIndex, search, fit } from '../05.mjs'
import { A, B } from '../02.mjs'

const [oldPage, newPage, other] = search(buildIndex(), [
  '免费版',
  '离线',
  '编辑',
])
for (const room of [40, 52]) {
  for (const order of [
    [oldPage, newPage],
    [newPage, oldPage],
  ]) {
    const input = fit([...order, other], room + 20, 20)
    const has = (book) =>
      input.some(
        (source) =>
          source.book === book && source.page === 3 && source.text
      )
    const first = order[0].book === A ? 'A' : 'B'
    console.log(room, first, has(B), has(A) && has(B))
  }
}
