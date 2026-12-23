import assert from 'node:assert/strict'
import { difference, exportBoth } from '../09.mjs'
import { pageOf } from '../01.mjs'
import { A, B } from '../02.mjs'
const metrics = difference(pageOf(A, 4), pageOf(B, 4))
const { csv } = exportBoth(metrics)
const [top, line] = csv.split('\r\n').map((row) => row.split(','))
// 把列名和对应的值配成对象
const cells = Object.fromEntries(
  top.map((key, index) => [key, line[index]])
)
function minimum(items, perRun) {
  if (!Number.isSafeInteger(items) || items < 0)
    throw Error('记录数有误')
  if (!Number.isSafeInteger(perRun) || perRun <= 0)
    throw Error('请先查单次上限')
  // 1n 表示大整数 1
  const count = BigInt(items)
  const limit = BigInt(perRun)
  return Number((count + limit - 1n) / limit)
}
assert.equal(cells.unit, '条/次')
const counts = [0, 1, 1000, 1001, 3000, 5000, 5001, 10000]
const rows = counts.map((count) => [
  count,
  minimum(count, Number(cells.old)),
  minimum(count, Number(cells.new)),
])
console.table(rows)
assert.deepEqual(
  rows.map((row) => row.slice(1)),
  [
    [0, 0],
    [1, 1],
    [1, 1],
    [2, 1],
    [3, 1],
    [5, 1],
    [6, 2],
    [10, 2],
  ]
)
for (const count of [-1, 0.5, NaN])
  assert.throws(() => minimum(count, 5000))
assert.throws(() => minimum(3000, 0))
