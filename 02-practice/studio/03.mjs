import { pageOf } from './01.mjs'
import { A, B } from './02.mjs'

// grant 是获准书号的集合。对 { book, page } 返回 value 或 error。
export function readAs(grant, args, library) {
  if (
    !args ||
    !Object.hasOwn(args, 'book') ||
    !grant.has(args.book)
  ) {
    return { error: 'denied' }
  }
  if (
    Object.keys(args).length !== 2 ||
    !Number.isInteger(args.page) ||
    args.page < 1
  ) {
    return { error: 'bad arguments' }
  }
  try {
    return { value: pageOf(args.book, args.page, library) }
  } catch {
    return { error: 'page unavailable' }
  }
}
if (import.meta.main) {
  for (const book of [A, B])
    for (const page of [0, 2, 99]) {
      console.log(book, page, readAs(new Set([A]), { book, page }))
    }
}
