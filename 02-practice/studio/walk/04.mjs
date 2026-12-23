import assert from 'node:assert/strict'
import {
  runSubagents,
  SharedBudget,
} from '../examples/research-workbench/src/subagents.mjs'
import { A, B } from '../02.mjs'
import { readAs } from '../03.mjs'
import { compare } from '../01.mjs'
const tasks = [
  { id: 'old', documentIds: [A] },
  { id: 'new', documentIds: [B] },
  { id: 'extra', documentIds: ['manual-c'] },
]
const budget = new SharedBudget({ modelRequests: 0, toolCalls: 2 })
const opened = []
const finished = []
const evidence = new Map()
// 旧版先等，新版交卷后叫醒它
const wait = Promise.withResolvers()
const results = await runSubagents({
  tasks,
  grant: { documentIds: [A, B] },
  budget,
  concurrency: 2,
  async worker({ id }, { grant, budget }) {
    opened.push(id)
    if (!budget.consume('toolCalls')) throw Error('budget')
    if (id === 'old') await wait.promise
    const [book] = grant.documentIds
    const { value } = readAs(new Set(grant.documentIds), {
      book,
      page: 2,
    })
    if (!value) throw Error('no page')
    const ref = 'read/' + id
    evidence.set(ref, value)
    finished.push(id)
    if (id === 'new') wait.resolve()
    return { sourceIds: [ref] }
  },
})
console.log(
  opened,
  finished,
  results.map((result) => result.id)
)
assert.deepEqual(finished, ['new', 'old'])
assert.equal(results[2].error.code, 'outside_grant')
assert.equal(budget.snapshot().toolCalls.used, 2)
const pages = results
  .slice(0, 2)
  .map((result) => evidence.get(result.sourceIds[0]))
assert.deepEqual(
  pages.map((page) => page.book),
  [A, B]
)
console.log(compare(...pages).summary)
