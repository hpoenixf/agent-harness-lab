import { readAs } from './03.mjs'
import { A, B } from './02.mjs'
import { compare } from './01.mjs'

// 两项委托共用 limit 次读取。两页齐全返回 ready，否则返回 partial。
export async function pair(limit = 2, hook = () => {}) {
  let left = limit
  async function assigned(book) {
    const privateMessages = [{ task: '核对导出说明', book }]
    if (left <= 0) return { book, error: 'budget' }
    left--
    // 记下派发时刻，单位是毫秒
    hook({ book, stage: 'sent', at: performance.now() })
    // 先让出执行机会，模拟等待读页
    await Promise.resolve()
    const result = readAs(new Set([book]), { book, page: 2 })
    privateMessages.push(result)
    hook({ book, stage: 'returned', at: performance.now() })
    return { book, ...result }
  }
  // 等两边交齐，按传入顺序取结果
  const [old, now] = await Promise.all([assigned(A), assigned(B)])
  if (old.error || now.error) return { status: 'partial', old, now }
  return { status: 'ready', ...compare(old.value, now.value) }
}
// 凭原文决定是否改稿。看 adopted 判断 draft 有没有被替换。
export function amend(draft, evidence) {
  if (
    evidence.book !== B ||
    !evidence.text.includes('编辑需要联网')
  ) {
    return { draft, adopted: false }
  }
  return {
    draft: '免费版可离线查看已缓存页面，编辑需要联网。',
    adopted: true,
    before: draft,
    source: evidence,
  }
}
if (import.meta.main) {
  console.log(await pair(2, console.log))
  const proof = readAs(new Set([B]), { book: B, page: 3 }).value
  console.log(amend('免费版可以离线编辑。', proof))
}
