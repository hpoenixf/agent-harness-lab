import assert from 'node:assert/strict'
import {
  createToolRegistry,
} from '../examples/research-workbench/src/extensions.mjs'
import { readAs } from '../03.mjs'
import { A, B } from '../02.mjs'
const reg = createToolRegistry()
let invoked = 0
reg.register('read_page', {
  description: '按页读允许查阅的手册',
  inputSchema: {
    type: 'object',
    additionalProperties: false,
    required: ['book', 'page'],
    properties: {
      book: { type: 'string' },
      page: { type: 'integer', minimum: 1 },
    },
  },
  execute(args) {
    invoked++
    return readAs(new Set([A]), args)
  },
})
const samples = [
  [A, '2'],
  [B, 2],
  [A, 99],
  [A, 2],
]
const log = []
for (const [book, page] of samples) {
  const response = await reg.dispatch({
    id: 't' + log.length,
    name: 'read_page',
    args: { book, page },
  })
  log.push([
    response.dispatched,
    response.status,
    response.output?.error ?? response.output?.value?.page,
  ])
}
console.table(log)
assert.equal(invoked, 3)
assert.deepEqual(log, [
  [false, 'failed', undefined],
  [true, 'completed', 'denied'],
  [true, 'completed', 'page unavailable'],
  [true, 'completed', 2],
])
