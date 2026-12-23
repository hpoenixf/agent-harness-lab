import {
  createChatGateway,
} from '../examples/research-workbench/src/gateway.mjs'
import { advise } from './advisor.mjs'
import { question } from './material.mjs'

export function makeProposer(gateway, request, maxDelay = 30) {
  const tool = {
    name: 'suggest_start',
    description: '只提议一个新开场时刻，不预约。',
    inputSchema: {
      type: 'object',
      required: ['start'],
      additionalProperties: false,
      properties: {
        start: {
          type: 'string',
          description: '本地钟点，写作 HH:MM',
        },
      },
    },
  }
  return async (last) => {
    const hours = last.findings.find(
      (finding) => finding.name === '开放时间'
    )
    const machine = last.findings.find(
      (finding) => finding.name === '设备检查'
    )
    const context = {
      original: request.start,
      end: request.end,
      maxDelay,
      tried: last.question.start,
      open: hours.open,
      close: hours.close,
      arrive: hours.start,
      leave: hours.end,
      serviceStart: machine.start,
      serviceEnd: machine.end,
      overlap: machine.overlap,
    }
    const messages = [
      {
        role: 'user',
        text:
          '请避开检修，计入准备和整理。原定和已试时间为当地钟点，其余数值以分钟计，' +
          '时刻从零时算起。只能比原定开场稍晚，结束时间不变，最多推迟 maxDelay 分钟。' +
          '可以调用 suggest_start 提议一次。找不到方案就不调用。\n' +
          JSON.stringify(context),
      },
    ]
    const reply = await gateway.next({
      messages,
      tools: [tool],
      signal: AbortSignal.timeout(60000),
    })
    if (reply.complete === false) throw Error('建议未收全')
    if (!reply.calls.length) return null
    if (
      reply.calls.length !== 1 ||
      reply.calls[0].name !== tool.name ||
      !reply.calls[0].id
    ) {
      throw Error('需要一条可核对的时间建议')
    }
    return reply.calls[0].args
  }
}
if (import.meta.main) {
  const live = process.argv.includes('--live')
  const stub = {
    async next() {
      return {
        calls: [
          {
            id: 'demo',
            name: 'suggest_start',
            args: { start: '14:15' },
          },
        ],
      }
    },
  }
  const gateway = live
    ? createChatGateway({
        baseUrl: process.env.HARNESS_BASE_URL,
        model: process.env.HARNESS_MODEL,
        apiKey: process.env.HARNESS_API_KEY,
        stream: false,
      })
    : stub
  const result = await advise(
    question,
    makeProposer(gateway, question)
  )
  console.log(
    live ? '外部接口' : '固定建议',
    result.attempts.map((attempt) => attempt.question.start),
    result.reason
  )
}
