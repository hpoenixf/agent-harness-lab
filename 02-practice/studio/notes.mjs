import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const tool = {
  type: 'function',
  function: {
    name: 'read_note',
    description:
      '读取客服的一条原始答复。搬家问 move，找回误删问 undo。',
    parameters: {
      type: 'object',
      properties: {
        topic: { type: 'string', enum: ['move', 'undo'] },
      },
      required: ['topic'],
    },
  },
}

const question = '笔记打包带走，改来改去的老底稿也跟着走吗？'
const note =
  '走的时候会给你一摞定稿，早先拿红笔划掉的那些，可不在行李里。'
const instruction =
  '请判断老底稿是否随包带走。仅输出 JSON，必须有两个字段。' +
  'answer 只能填“能”“不能”或“没说”。' +
  'quote 逐字抄写支持判断的一整句，保留标点。'

export function reviewDraft(draft, source) {
  const quote = draft?.quote
  if (typeof quote !== 'string' || !quote.trim()) return '缺少引文'
  if (!['能', '不能', '没说'].includes(draft?.answer))
    return '请核对答复'
  // 从句号后面切开，保留句号
  const sentences = source.split(/(?<=。)/)
  if (!sentences.includes(quote)) return '引文与原句不符'
  return '原句相符，待人复核'
}

export async function study(ask, next, read) {
  const messages = [
    { role: 'system', content: '先用工具查一条答复。' },
    { role: 'user', content: ask },
  ]
  const reply = await next({ messages, tools: [tool] })
  // 没给调用列表，就用空数组
  const calls = reply.tool_calls ?? []
  if (calls.length !== 1) return '只接受一次调用'
  const call = calls[0].function
  if (call?.name !== 'read_note') return '工具不符'
  const args = call.arguments
  if (args?.topic !== 'move' || Object.keys(args).length !== 1)
    return '超出迁移资料范围'
  const source = read(args.topic)
  messages.push(reply, {
    role: 'tool',
    tool_name: call.name,
    content: source,
  })
  messages.push({ role: 'user', content: instruction })
  const result = await next({ messages, format: 'json' })
  return reviewDraft(JSON.parse(result.content), source)
}

const endpoint = 'http://127.0.0.1:11434/api/chat'
const settings = {
  model: 'qwen3:1.7b',
  stream: false,
  think: false,
  options: { temperature: 0, seed: 7, num_predict: 220 },
}
async function local(input) {
  const response = await fetch(endpoint, {
    method: 'POST',
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(60000),
  })
  if (!response.ok) throw Error('HTTP ' + response.status)
  return response.json()
}

function records(name) {
  const url = new URL(
    './records/' + name + '.json',
    // 从当前模块的位置找实录
    import.meta.url
  )
  return JSON.parse(readFileSync(url, 'utf8'))
}
async function run(name, ask, live) {
  const turns = live ? [] : records(name)
  async function next(request) {
    const input = { ...settings, ...request }
    const saved = turns.shift()
    if (!live) assert.deepEqual(input, saved.input)
    const raw = live ? await local(input) : saved.raw
    if (!raw.done || raw.done_reason !== 'stop')
      throw Error('本轮没有收全')
    console.log(JSON.stringify(raw.message))
    return raw.message
  }
  const status = await study(ask, next, (topic) => {
    console.log('读取', topic, note)
    return note
  })
  assert.equal(turns.length, 0)
  console.log(status)
}

if (import.meta.main) {
  const live = process.argv.includes('--local')
  await run('move', '我准备搬家。' + question, live)
  await run('switch', '我准备换软件。' + question, live)
  if (!live) {
    const [, last] = records('quote')
    const source = last.input.messages[3].content
    const draft = JSON.parse(last.raw.message.content)
    console.log(draft, reviewDraft(draft, source))
  }
}
