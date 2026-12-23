import assert from 'node:assert/strict'
import {
  retrieveDocuments,
  buildContext,
} from '../examples/research-workbench/src/context.mjs'
import {
  manuals,
} from '../examples/research-workbench/fixtures/manuals.mjs'
for (const query of [
  '免费版离线编辑',
  '免费版 离线 编辑',
  '离线 编辑 企业版',
]) {
  const hits = retrieveDocuments({
    documents: manuals,
    query,
    limit: 3,
  })
  console.log(
    query,
    hits.map((hit) => [hit.documentId, hit.page, hit.score])
  )
}
const text = manuals['manual-b-v2'].pages[2].repeat(20)
const messages = [
  { role: 'assistant', calls: [{ id: 'left' }, { id: 'right' }] },
  {
    role: 'tool',
    callId: 'left',
    result: { status: 'ok', sourceId: 'p3', text },
  },
  { role: 'tool', callId: 'right', result: { status: 'denied' } },
  { role: 'assistant', calls: [{ id: 'last' }] },
  {
    role: 'tool',
    callId: 'last',
    result: { status: 'ok', text: '保留这一轮' },
  },
]
for (const [complete, same] of [
  [true, true],
  [false, true],
  [true, false],
]) {
  const input = messages.filter(
    (message) => complete || message.callId !== 'right'
  )
  const result = await buildContext({
    messages: input,
    maxChars: 540,
    sources: {
      async get(id) {
        return { id, text: same ? text : text.slice(1) }
      },
    },
  })
  console.log(
    complete,
    same,
    result.charCount,
    result.fits,
    result.externalizedSourceIds
  )
  assert.equal(result.fits, complete && same)
  assert.equal(messages[1].result.text, text)
}
