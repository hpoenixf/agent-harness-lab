// Node.js 24. Only the display group changes during the first three trials.
import assert from 'node:assert/strict'

const rows = [
  ...Array.from({length: 19}, (_, i) => ({name: '示例' + (i + 1), group: '文件处理'})),
  {name: '查行情', group: '基金研究'},
  {name: '查持仓', group: '个人数据'}
]
const holdings = rows[20]
const all = rows.map(row => row.name)
const publicOnly = all.slice(0, 20)
const oldGroups = new Set(['基金研究', '文件处理'])
const disabled = new Set<string>()
function allowed(name: string, grant: boolean) {
  return !disabled.has(name) && (name !== holdings.name || grant)
}
function request(grant: boolean, mode: 'legacy' | 'full' | 'direct' | 'portfolio') {
  const eligible = rows.filter(row => allowed(row.name, grant))
  const tools = eligible.filter(row => {
    if (mode === 'legacy') return oldGroups.has(row.group)
    if (mode === 'direct') return false
    if (mode === 'portfolio') return row.name === holdings.name
    return true
  }).map(row => row.name)
  return {tools}
}
function check(label: string, grant: boolean, mode: Parameters<typeof request>[1], expected: string[]) {
  const {tools} = request(grant, mode)
  assert.deepEqual(tools, expected)
  console.log(label, tools.length, tools.includes(holdings.name) ? '含查持仓' : '无查持仓')
}
check('旧版，个人数据', true, 'legacy', publicOnly)
holdings.group = '基金研究'
check('旧版，拖回原组', true, 'legacy', all)
holdings.group = '个人数据'
check('旧版，再移出去', true, 'legacy', publicOnly)
check('修复，仍在新组', true, 'full', all)
rows[19].group = '随便看看'
check('只改行情组名', true, 'full', all)
holdings.group = '随便看看'
check('同组，有授权', true, 'full', all)
check('同组，无授权', false, 'full', publicOnly)
disabled.add(holdings.name)
check('有授权，已停用', true, 'full', publicOnly)
disabled.clear()
check('解释溢价，直答', true, 'direct', [])
check('查询持仓，按需选择', true, 'portfolio', ['查持仓'])
check('查询持仓，无授权', false, 'portfolio', [])
// Recheck at execution, even if the description was sent before revocation.
let reads = 0
function readHoldings(grantNow: boolean) {
  if (!allowed(holdings.name, grantNow)) return '拒绝'
  reads++
  return '模拟持仓'
}
const sent = request(true, 'portfolio')
assert(sent.tools.includes(holdings.name))
assert.equal(readHoldings(false), '拒绝')
assert.equal(reads, 0)
assert.equal(readHoldings(true), '模拟持仓')
assert.equal(reads, 1)
console.log('发出后撤权，读取 0 次。重新授权后，读取 1 次。')
