// run.mjs 将工作目录明确设为 mine 或 studio。只导入当前题会用到的程序。
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  readdirSync,
  writeFileSync,
} from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { manuals } from '../../shared/manuals.mjs'

const A = 'manual-a-v1'
const B = 'manual-b-v2'
const load = (id) => import(pathToFileURL(resolve(id + '.mjs')))
function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), 'practice-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

test('01 第 2 页的回执和文档相符，越界时报错', async () => {
  const { pageOf } = await load('01')
  assert.equal(pageOf(B, 2).text, manuals[B].pages[1])
  assert.equal(pageOf(B, 2).page, 2)
  assert.throws(() => pageOf(B, 0))
  assert.throws(() => pageOf(B, 5))
})

test('01 去掉“仅”就不能确认新增，重名保护原件', async (t) => {
  const { pageOf, compare, render, save, readReport } =
    await load('01')
  const old = pageOf(A, 2)
  const next = pageOf(B, 2)
  const report = compare(old, next)
  assert.match(report.summary, /增加了 PDF/)
  assert.deepEqual(report.sources, [old, next])
  assert.match(render(report), /第 2 页/)
  const dir = scratch(t)
  save(dir, 'first', report)
  const uncertain = compare(
    { ...old, text: old.text.replace('仅', '') },
    next
  )
  assert.match(uncertain.summary, /无法确认/)
  assert.throws(() => save(dir, 'first', uncertain))
  assert.deepEqual(readReport(join(dir, 'first.json')), report)
})

test('02 目录改指第六页时仍然能查到原文', async () => {
  const { moved, byContents, investigate } = await load('02')
  const library = structuredClone(moved)
  library[B].pages.splice(4, 0, '打印设置。')
  library[B].pages[0] = '目录：导出格式见第 6 页。'
  const run = await investigate(byContents(), 3, library)
  assert.equal(run.status, 'done')
  assert.deepEqual(
    run.receipts.map((item) => item.page),
    [2, 1, 6]
  )
  assert.ok(run.receipts[2].turn > run.receipts[1].turn)
  assert.equal(run.report.sources[1].page, 6)
})

test('02 额度用完后不能再翻下一页', async () => {
  const { script, investigate, moved } = await load('02')
  const library = structuredClone(moved)
  Object.defineProperty(library[B].pages, 4, {
    get() {
      assert.fail('额度已用完，第五页仍被读取')
    },
  })
  const result = await investigate(
    script([
      [B, 1],
      [B, 5],
    ]),
    1,
    library
  )
  assert.equal(result.status, 'budget')
  assert.equal(result.receipts.length, 1)
})

test('03 越权时不查页码，获准后按指定版本读取', async () => {
  const { readAs } = await load('03')
  const { moved } = await load('02')
  const grant = new Set([A])
  for (const page of [2, 99]) {
    assert.deepEqual(readAs(grant, { book: B, page }), {
      error: 'denied',
    })
  }
  const allowed = new Set([B])
  assert.equal(
    readAs(allowed, { book: B, page: 5 }, moved).value.version,
    '2.1'
  )
  assert.equal(
    readAs(allowed, { book: B, page: 2, extra: true }).error,
    'bad arguments'
  )
})

test('04 两个助手共享额度，次数为零时不派发', async () => {
  const { pair } = await load('04')
  for (const limit of [0, 1, 2]) {
    const events = []
    const result = await pair(limit, (event) => events.push(event))
    assert.equal(
      events.filter((e) => e.stage === 'sent').length,
      limit
    )
    assert.equal(
      events.filter((e) => e.stage === 'returned').length,
      limit
    )
    assert.equal(result.status, limit === 2 ? 'ready' : 'partial')
    if (limit === 2)
      assert.deepEqual(
        result.sources.map((ref) => ref.book),
        [A, B]
      )
  }
})

test('04 无关原文不能替换旧稿', async () => {
  const { amend } = await load('04')
  const { pageOf } = await load('01')
  assert.deepEqual(amend('待查', pageOf(B, 2)), {
    draft: '待查',
    adopted: false,
  })
  assert.equal(amend('待查', pageOf(B, 3)).adopted, true)
})

test('05 太长的页只留出处，后面的短页仍能装入', async () => {
  const { buildIndex, search, fit, reopen } = await load('05')
  const refs = search(buildIndex(), ['免费版', '离线', '编辑'])
  assert.equal(refs[0].page, 3)
  const short = { ...refs[0], text: '短' }
  const [long, kept] = fit([refs[0], short], 3, 2)
  assert.equal(long.text, undefined)
  assert.equal(kept.text, '短')
  assert.equal(reopen(long), refs[0].text)
  assert.throws(() => reopen({ ...long, version: '已过期' }))
})

test('06 重新打开仍记得顺序，不串组，不继承临时语言', async (t) => {
  const { notebook } = await load('06')
  const file = join(scratch(t), 'prefs.sqlite')
  const a = notebook(file)
  try {
    a.remember('甲', '结论在前')
    assert.equal(a.prepare('甲', '一次', '英文').language, '英文')
  } finally {
    a.close()
  }
  const b = notebook(file)
  try {
    assert.equal(b.prepare('甲', '再来').language, '中文')
    assert.equal(b.prepare('甲', '再来').conclusionFirst, true)
    assert.equal(b.prepare('乙', '再来').conclusionFirst, false)
    b.forget('甲')
    assert.equal(b.prepare('甲', '再来').conclusionFirst, false)
  } finally {
    b.close()
  }
})

test('07 换件后旧脚注和旧下载请求都被拒绝', async (t) => {
  const { reader, baseline } = await load('07')
  const dir = scratch(t)
  baseline(dir)
  const server = reader(dir)
  await new Promise((ok, fail) =>
    server.once('error', fail).listen(0, '127.0.0.1', ok)
  )
  t.after(() => server.close())
  const get = (path) =>
    fetch('http://127.0.0.1:' + server.address().port + path)
  const opened = await get('/report/first.json')
  assert.equal(opened.status, 200)
  const id = opened.headers.get('X-Report-Copy')
  assert.ok(id)
  const suffix = '?copy=' + encodeURIComponent(id)
  const file = join(dir, 'first.json')
  assert.equal(
    await (await get('/file/first.json' + suffix)).text(),
    readFileSync(file, 'utf8')
  )
  const report = await opened.json()
  report.sources[1].text = '另一份报告'
  writeFileSync(file, JSON.stringify(report))
  for (const path of ['/file/first.json', '/note/first.json/2']) {
    assert.equal((await get(path + suffix)).status, 409)
  }
})

test('08 第 9 毫秒不能抢，第 10 毫秒接手，第 11 毫秒拒绝旧号', async (t) => {
  const { queue } = await load('08')
  const file = join(scratch(t), 'jobs.sqlite')
  const a = queue(file)
  const b = queue(file)
  try {
    a.submit('show')
    const first = a.take('show', 0, 10)
    assert.ok(first)
    assert.equal(b.take('show', 9, 10), null)
    const next = b.take('show', 10, 10)
    assert.ok(next && next !== first)
    assert.equal(a.finish('show', first, 11, { old: true }), 0)
    assert.equal(b.finish('show', next, 11, { old: false }), 1)
    assert.deepEqual(JSON.parse(a.get('show').body), { old: false })
    a.submit('stop')
    const ticket = a.take('stop', 0)
    b.cancel('stop')
    assert.equal(a.finish('stop', ticket, 1, {}), 0)
  } finally {
    a.close()
    b.close()
  }
})

test('09 新版上限降低时保留负号，跨单位拒绝比较', async () => {
  const { pageOf } = await load('01')
  const { difference, exportBoth } = await load('09')
  const old = pageOf(A, 4)
  const next = {
    ...pageOf(B, 4),
    text: '免费版每次最多导出 900 条记录。',
  }
  const result = difference(old, next)
  assert.equal(result.delta, -100)
  const { body, csv } = exportBoth(result)
  assert.match(body, /-100/)
  assert.equal(csv, 'old,new,delta,unit\r\n1000,900,-100,条/次')
  assert.throws(() =>
    difference(old, {
      ...next,
      text: next.text.replace('每次', '每日'),
    })
  )
})

test('10 两个问题同属一项任务，重送不会串题或重复采用', async (t) => {
  const { followup } = await load('10')
  const file = join(scratch(t), 'followup.sqlite')
  const a = followup(file)
  try {
    a.ask('q1', 'desk')
    a.ask('q2', 'desk')
    assert.equal(a.receive('q1', 'desk', '只看免费版'), 'accepted')
    assert.equal(a.get('q1').result, null)
  } finally {
    a.close()
  }
  const b = followup(file)
  try {
    assert.equal(b.receive('q1', 'desk', '只看免费版'), 'duplicate')
    assert.equal(b.get('q2').answer, null)
    assert.equal(b.apply('q1', 'desk'), 1)
    assert.equal(b.apply('q1', 'desk'), 0)
    assert.match(b.get('q1').result, /4000/)
  } finally {
    b.close()
  }
})

test('11 相同引用页也能分清选页、读取与保存错误', async () => {
  const { trace, review } = await load('11')
  const rows = ['select', 'read', 'publish'].map(trace)
  assert.deepEqual(
    rows.map((r) => r.cited),
    [1, 1, 1]
  )
  assert.deepEqual(rows.map(review), ['选页待查', '读取', '保存'])
  assert.equal(review(trace()), '这条引用可核对')
  assert.equal(
    review({ ...trace(), version: '过期' }),
    '版本不可用'
  )
})

test('12 缺页不写文件，读回既有报告时不再创建模型接口', async (t) => {
  const { byContents, moved } = await load('02')
  const { deliver } = await load('12')
  const dir = scratch(t)
  const missing = structuredClone(moved)
  missing[B].pages.pop()
  await assert.rejects(deliver(dir, 'monday', byContents, missing))
  assert.deepEqual(readdirSync(dir), [])
  const first = await deliver(dir, 'monday', byContents)
  assert.equal(first.reused, false)
  assert.equal(first.report.sources[1].page, 5)
  assert.equal(first.report.metrics.delta, 4000)
  assert.match(first.report.body, /不含操作历史/)
  const again = await deliver(dir, 'monday', () =>
    assert.fail('重读时又调用了模型')
  )
  assert.equal(again.reused, true)
  assert.deepEqual(again.report, first.report)
})
