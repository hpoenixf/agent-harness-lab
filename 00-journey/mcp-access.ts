// 第 32 章。离线模拟工具清单和调用的权限判断，不是 MCP 或 OAuth 实现。
// 这里的编号只是测试夹具的索引。真实系统由可信授权服务核验凭证。
import assert from 'node:assert/strict'

type Grant = {
  user: string
  app: string
  audience: string
  scopes: string[]
  expires: number
  active: boolean
}
type Request =
  | { id: number, method: 'tools/list' }
  | { id: number, method: 'tools/call', params: {
      name: string, arguments: { code: string, day: string }
    } }

const friday = { code: 'GREEN', day: '周五' }
const thursday = { code: 'GREEN', day: '周四' }
const prices = new Map([['GREEN/周四', '1.23 元'], ['GREEN/周五', '1.26 元']])
const now = 10
const original: Grant = {
  user: '老周', app: '原助手', audience: '行情服务', scopes: ['行情'],
  expires: 20, active: true
}
const grants = new Map<number, Grant>([[1, original]])
const accounts = new Map([['老周', new Set(['GREEN'])]])
const queries: number[] = []

function server(grantId: number, request: Request) {
  const grant = grants.get(grantId)
  if (!grant?.active || grant.expires <= now || grant.audience !== '行情服务') {
    return '需要重新授权'
  }
  const allowed = grant.scopes.includes('行情')
  if (request.method === 'tools/list') return allowed ? ['查收盘价'] : []
  const { name, arguments: args } = request.params
  if (!allowed || name !== '查收盘价') return '未授权该工具'
  if (!accounts.get(grant.user)?.has(args.code)) return '账号无权查看'
  if (Object.keys(args).length !== 2 || !['周四', '周五'].includes(args.day)) return '参数不符'
  queries.push(request.id)
  return prices.get(args.code + '/' + args.day) ?? '暂无行情'
}

function quote(id: number, args: typeof friday, name = '查收盘价'): Request {
  return { id, method: 'tools/call', params: { name, arguments: args } }
}

function check(key: number, request: Request, expected: string | string[], reads = 0) {
  const before = queries.length
  const answer = server(key, request)
  assert.deepEqual(answer, expected)
  assert.deepEqual(queries.slice(before), reads ? [request.id] : [])
  console.log(request.id, request.method, answer, '新增查询', queries.length - before)
  return answer
}

check(1, { id: 1, method: 'tools/list' }, ['查收盘价'])
const history = check(1, quote(2, friday), '1.26 元', 1)
original.active = false
check(1, quote(3, thursday), '需要重新授权')
console.log('翻聊天记录', history, '没有新请求')
assert.deepEqual(queries, [2])

grants.set(2, { ...original, active: true })
check(2, quote(4, thursday), '1.23 元', 1)
check(1, quote(5, thursday), '需要重新授权')
check(2, quote(6, friday, '读持仓'), '未授权该工具')
check(2, quote(7, { ...friday, code: 'OTHER' }), '账号无权查看')
grants.set(3, { ...original, active: true, audience: '日历服务' })
check(3, quote(8, friday), '需要重新授权')
grants.set(4, { ...original, active: true, expires: now })
check(4, quote(9, friday), '需要重新授权')
grants.set(5, { ...original, active: true, scopes: [] })
check(5, { id: 10, method: 'tools/list' }, [])
check(5, quote(11, friday), '未授权该工具')
accounts.get('老周')!.delete('GREEN')
check(2, quote(12, friday), '账号无权查看')
assert.deepEqual(queries, [2, 4])
console.log('真正查过行情的请求编号', queries)
