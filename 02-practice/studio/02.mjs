import { pageOf, compare, render } from './01.mjs'
import {
  manuals,
} from './examples/research-workbench/fixtures/manuals.mjs'
import {
  createChatGateway,
} from './examples/research-workbench/src/gateway.mjs'

export const A = 'manual-a-v1'
export const B = 'manual-b-v2'
export const moved = {
  ...manuals,
  [B]: {
    ...manuals[B],
    version: '2.1',
    pages: [
      '目录：导出格式见第 5 页。',
      '编辑后自动保存。',
      ...manuals[B].pages.slice(2),
      manuals[B].pages[1],
    ],
  },
}
// 按 [书号, 页码] 的顺序逐次提议，读完后返回空调用列表。
export function script(order) {
  let step = 0
  return {
    async next() {
      if (step === order.length)
        return { text: '请核对资料', calls: [] }
      const [book, page] = order[step]
      step += 1
      return {
        calls: [
          {
            id: 'r' + step,
            name: 'read_page',
            args: { book, page },
          },
        ],
      }
    },
  }
}
const tool = {
  name: 'read_page',
  description: '按手册编号、从 1 开始的页码取原文',
  inputSchema: {
    type: 'object',
    additionalProperties: false,
    properties: {
      book: { type: 'string', enum: [A, B] },
      page: { type: 'integer', minimum: 1 },
    },
    required: ['book', 'page'],
  },
}
// 每次成功读页都记入 receipts。只有 done 才附上 report。
export async function investigate(
  gateway,
  limit = 3,
  library = moved
) {
  const messages = [
    {
      role: 'user',
      text: '比较两版导出格式。旧版读第 2 页，新版先看第 1 页目录。',
    },
  ]
  const seen = new Set()
  const receipts = []
  const maxTurns = 8
  for (let turn = 1; turn <= maxTurns; turn++) {
    const reply = await gateway.next({
      messages,
      tools: [tool],
      // 每轮等满 20 秒就发出中止信号
      signal: AbortSignal.timeout(20000),
    })
    if (reply.complete === false) throw Error('回答被截断')
    if (!reply.calls.length) {
      const proof = (book) =>
        receipts.find(
          (receipt) =>
            receipt.book === book &&
            receipt.text.startsWith('导出：')
        )
      if (!proof(A) || !proof(B))
        return { status: 'missing', receipts }
      return {
        status: 'done',
        receipts,
        report: compare(proof(A), proof(B)),
        draft: reply.text,
      }
    }
    if (turn === maxTurns) break
    messages.push({ role: 'assistant', ...reply })
    for (const call of reply.calls) {
      if (call.name !== tool.name || !call.id || seen.has(call.id))
        throw Error('bad call')
      seen.add(call.id)
      if (receipts.length >= limit)
        return { status: 'budget', receipts }
      const { book, page } = call.args
      if (![A, B].includes(book)) throw Error('denied')
      const result = pageOf(book, page, library)
      receipts.push({ ...result, call: call.id, turn })
      messages.push({ role: 'tool', callId: call.id, result })
    }
  }
  return { status: 'turns', receipts }
}

if (import.meta.main) {
  const live = process.argv.includes('--live')
  const gateway = live
    ? createChatGateway({
        // 从启动程序的环境里取配置
        baseUrl: process.env.HARNESS_BASE_URL,
        model: process.env.HARNESS_MODEL,
        apiKey: process.env.HARNESS_API_KEY,
        stream: false,
      })
    : script([
        [A, 2],
        [B, 1],
        [B, 5],
      ])
  const result = await investigate(gateway)
  console.log(
    result.receipts.map((receipt) => [
      receipt.call,
      receipt.book,
      receipt.page,
    ]),
    result.status
  )
  if (result.report) console.log(render(result.report))
}

// 返回带 next 方法的接口。先取目录，再从回信里找页码。
export function byContents() {
  const ask = (id, book, page) => ({
    id,
    name: 'read_page',
    args: { book, page },
  })
  return {
    async next({ messages }) {
      const hits = messages.filter(
        (message) => message.role === 'tool'
      )
      if (!hits.length)
        return { calls: [ask('a', A, 2), ask('b-index', B, 1)] }
      if (hits.length === 2) {
        const entry = hits.find(
          (message) => message.callId === 'b-index'
        )?.result
        const page = /^目录：导出格式见第 ([1-9][0-9]*) 页。$/.exec(
          entry?.text
        )
        if (page)
          return { calls: [ask('b-page', B, Number(page[1]))] }
      }
      return { calls: [], text: '请核对读取结果' }
    },
  }
}
