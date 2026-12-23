import test from 'node:test'
import assert from 'node:assert/strict'
import {
  copyFileSync,
  mkdtempSync,
  rmSync,
  readFileSync,
  existsSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { pageOf, compare, save } from '../01.mjs'
import {
  A,
  B,
  script,
  moved,
  investigate,
  byContents,
} from '../02.mjs'
import { readAs } from '../03.mjs'
import { pair, amend } from '../04.mjs'
import { buildIndex, search, fit, reopen } from '../05.mjs'
import { notebook } from '../06.mjs'
import { reader, baseline } from '../07.mjs'
import { queue } from '../08.mjs'
import { difference, exportBoth } from '../09.mjs'
import { followup } from '../10.mjs'
import { trace, review } from '../11.mjs'
import { deliver } from '../12.mjs'
function temp(context) {
  const dir = mkdtempSync(join(tmpdir(), 'book-'))
  context.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}
function cli(cwd, num, ...args) {
  const file = fileURLToPath(
    new URL('../' + num + '.mjs', import.meta.url)
  )
  return spawnSync(process.execPath, [file, ...args], {
    cwd,
    encoding: 'utf8',
    timeout: 10000,
  })
}

test('01 从另一个目录开启新进程', (context) => {
  const writerDir = temp(context)
  const readerDir = temp(context)
  assert.equal(cli(writerDir, '01').status, 0)
  const path = join(writerDir, '.runs', 'first.json')
  assert.match(
    cli(readerDir, '01', 'read', path).stdout,
    /增加了 PDF/
  )
  // 这里预期同名写入会报错
  assert.throws(
    () => save(join(writerDir, '.runs'), 'first', {}),
    /EEXIST/
  )
  const old = pageOf(A, 2)
  old.text = old.text.replace('仅', '')
  assert.match(compare(old, pageOf(B, 2)).summary, /无法确认/)
})

test('01 换个说法就不能沿用旧的解析规则', () => {
  const page = pageOf(B, 2)
  page.text = page.text.replace(/^导出：/, '另存为：')
  assert.throws(() => compare(pageOf(A, 2), page), /需要导出说明/)
})

test('02 第四个提议没有触发第四次读取', async () => {
  const order = Array(5).fill([B, 1])
  let reads = 0
  // 拦住数组读取，数数第一页被取了几次
  const pages = new Proxy(moved[B].pages, {
    get(target, key) {
      if (key === '0') reads++
      return target[key]
    },
  })
  const run = await investigate(script(order), 3, {
    [B]: { ...moved[B], pages },
  })
  assert.equal(run.status, 'budget')
  assert.equal(run.receipts.length, 3)
  assert.equal(reads, 3)
  const incomplete = await investigate(script([[A, 2]]))
  assert.equal(incomplete.status, 'missing')
})

test('02 最后一轮可以收工，不能再读一页', async () => {
  const order = [[A, 2], ...Array(5).fill([B, 1]), [B, 5]]
  const source = script(order)
  const seen = []
  const gateway = {
    async next(input) {
      const messages = input.messages
      const last = messages[messages.length - 1]
      seen.push(last.callId)
      return source.next(input)
    },
  }
  const ok = await investigate(gateway, 8)
  assert.equal(ok.status, 'done')
  assert.equal(seen[7], 'r7')

  const pages = new Proxy(moved[B].pages, {
    get(target, key) {
      if (key === '4') assert.fail('第八轮不该再翻第五页')
      return target[key]
    },
  })
  const late = [[A, 2], ...Array(6).fill([B, 1]), [B, 5]]
  const stop = await investigate(script(late), 8, {
    ...moved,
    [B]: { ...moved[B], pages },
  })
  assert.equal(stop.status, 'turns')
  assert.equal(stop.receipts.length, 7)
})

test('03 未获准的文档不透露页数', () => {
  const grant = new Set([A])
  assert.deepEqual(
    readAs(grant, { book: B, page: 2 }),
    readAs(grant, { book: B, page: 99 })
  )
  assert.equal(
    readAs(grant, { book: A, page: 0 }).error,
    'bad arguments'
  )
  assert.equal(
    readAs(grant, { book: A, page: 99 }).error,
    'page unavailable'
  )
})

test('04 两个助手共用一次额度', async () => {
  const events = []
  const result = await pair(1, (event) => events.push(event.stage))
  assert.equal(result.status, 'partial')
  assert.deepEqual(events, ['sent', 'returned'])
  assert.equal(amend('待核', pageOf(B, 2)).adopted, false)
  assert.match(amend('待核', pageOf(B, 3)).draft, /编辑需要联网/)
})

test('05 便签能读回相同版本', () => {
  const refs = search(buildIndex(), ['免费版', '离线', '编辑'])
  const notes = fit(refs, 60, 20)
  assert.equal(notes[1].text, undefined)
  assert.match(reopen(notes[1]), /企业版/)
  assert.throws(() => reopen(notes[1], moved), /version/)
})

test('06 下一次任务不继承临时语言', (context) => {
  const path = join(temp(context), 'prefs.sqlite')
  let preferences = notebook(path)
  preferences.remember('desk', '结论放前面')
  assert.equal(
    preferences.prepare('desk', '甲', '英文').language,
    '英文'
  )
  preferences.close()
  preferences = notebook(path)
  const prepared = preferences.prepare('desk', '乙')
  assert.equal(prepared.language, '中文')
  assert.equal(prepared.conclusionFirst, true)
  assert.equal(
    preferences.prepare('else', '乙').conclusionFirst,
    false
  )
  preferences.forget('desk')
  assert.equal(
    preferences.prepare('desk', '丙').conclusionFirst,
    false
  )
  preferences.close()
})

test('07 两次下载内容相同，脚注读保存的副本', async (context) => {
  const dir = temp(context)
  const report = compare(pageOf(A, 2), pageOf(B, 2))
  save(dir, 'old', report)
  report.sources[1].title = '后来改的名字'
  save(dir, 'new', report)
  const server = reader(dir)
  await new Promise((resolve) =>
    server.listen(0, '127.0.0.1', resolve)
  )
  context.after(() => server.close())
  const get = (path) =>
    fetch('http://127.0.0.1:' + server.address().port + path)
  const opened = await get('/report/old.json')
  const copy = opened.headers.get('X-Report-Copy')
  assert.ok(copy)
  const suffix = '?copy=' + copy
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await (await get('/file/old.json' + suffix)).text()
    assert.equal(text, readFileSync(join(dir, 'old.json'), 'utf8'))
  }
  assert.equal(
    (await (await get('/note/old.json/2')).json()).title,
    '产品手册 B'
  )
  assert.equal((await get('/note/old.json/9')).status, 404)
  copyFileSync(join(dir, 'new.json'), join(dir, 'old.json'))
  for (const path of ['/file/old.json', '/note/old.json/2']) {
    assert.equal((await get(path + suffix)).status, 409)
  }
  const current = await get('/note/old.json/2')
  assert.equal((await current.json()).title, '后来改的名字')
})

test('07 重开书架先核对基准文件，保留不同的旧稿', (context) => {
  const dir = temp(context)
  baseline(dir)
  baseline(dir)
  const other = temp(context)
  save(other, 'first', { summary: '旧版原件' })
  assert.throws(() => baseline(other), /换一个书架目录/)
  assert.equal(
    JSON.parse(readFileSync(join(other, 'first.json'))).summary,
    '旧版原件'
  )
})

test('08 接手后拒绝旧写入，取消后也拒绝', (context) => {
  const file = join(temp(context), 'queue.sqlite')
  const jobs = queue(file)
  const other = queue(file)
  jobs.submit('a')
  const old = jobs.take('a', 0, 10)
  assert.equal(other.take('a', 9), null)
  const fresh = other.take('a', 10, 10)
  assert.equal(jobs.finish('a', old, 11, {}), 0)
  assert.equal(other.finish('a', fresh, 11, { v: 2 }), 1)
  assert.equal(jobs.get('a').body, '{"v":2}')
  jobs.submit('b')
  const ticket = jobs.take('b', 10)
  assert.equal(other.cancel('b'), 1)
  assert.equal(jobs.finish('b', ticket, 11, {}), 0)
  jobs.close()
  other.close()
})

test('08 保存前后各中断一次', (context) => {
  const dir = temp(context)
  for (const point of ['before', 'after']) {
    assert.equal(cli(dir, '08', 'submit', point).status, 0)
    assert.equal(cli(dir, '08', 'work', point, point).status, 75)
    const inspect = cli(dir, '08', 'inspect', point)
    assert.match(
      inspect.stdout,
      point === 'before' ? /running/ : /saved/
    )
    if (point === 'after') {
      const again = cli(dir, '08', 'work', point, point)
      assert.equal(again.status, 1)
      assert.match(again.stderr, /未触发中断/)
      assert.equal(
        cli(dir, '08', 'work', point).stdout,
        inspect.stdout
      )
    }
  }
})

test('09 同一份数值同时写入报告和下载表', () => {
  const oldPage = pageOf(A, 4)
  const newPage = pageOf(B, 4)
  const out = exportBoth(difference(oldPage, newPage))
  assert.match(out.body, /4000/)
  assert.match(out.csv, /1000,5000,4000,条\/次/)
  newPage.text = newPage.text.replace('每次', '每日')
  assert.throws(() => difference(oldPage, newPage), /不可比较/)
})

test('10 答复收妥后退出，重开只采用一次', (context) => {
  const path = join(temp(context), 'reply.sqlite')
  let requests = followup(path)
  requests.ask('q', 't')
  assert.throws(() => requests.receive('q', 'other', '只看免费版'))
  assert.equal(requests.receive('q', 't', '只看免费版'), 'accepted')
  assert.equal(requests.get('q').result, null)
  requests.close()
  requests = followup(path)
  assert.equal(
    requests.receive('q', 't', '只看免费版'),
    'duplicate'
  )
  assert.equal(requests.apply('q', 't'), 1)
  assert.equal(requests.apply('q', 't'), 0)
  assert.match(requests.get('q').result, /4000/)
  requests.close()
})

test('11 三张一样的错页截图，有三个起因', () => {
  const rows = ['select', 'read', 'publish'].map(trace)
  assert.deepEqual(
    rows.map((row) => row.cited),
    [1, 1, 1]
  )
  assert.deepEqual(rows.map(review), ['选页待查', '读取', '保存'])
  assert.equal(review(trace()), '这条引用可核对')
})

test('12 缺页不出报告，重读不再调模型', async (context) => {
  const dir = temp(context)
  const bad = structuredClone(moved)
  bad[B].pages.pop()
  const make = () => byContents()
  await assert.rejects(deliver(dir, 'a', make, bad), /missing/)
  assert.equal(existsSync(join(dir, 'a.json')), false)
  const first = await deliver(dir, 'a', make)
  assert.equal(first.report.metrics.delta, 4000)
  assert.match(
    first.report.body,
    /3000 条笔记没超过.*5000 条.*不含操作历史/
  )
  const second = await deliver(dir, 'a', () =>
    assert.fail('重复请求')
  )
  assert.deepEqual(first.report, second.report)
  assert.equal(second.reused, true)
})

test('12 三千条刚好够，少一条就要分批', async (context) => {
  const dir = temp(context)
  for (const [limit, expected] of [
    [3000, '没超过'],
    [2999, '超过了'],
  ]) {
    const library = structuredClone(moved)
    library[B].pages[3] =
      '免费版每次最多导出 ' + limit + ' 条记录。'
    const { report } = await deliver(
      dir,
      'limit-' + limit,
      byContents,
      library
    )
    assert.ok(report.body.startsWith('3000 条笔记' + expected))
    assert.equal(report.metrics.right, limit)
  }
})

test('12 沿新目录读第六页，旧编号仍指向第五页', (context) => {
  const dir = temp(context)
  const old = cli(dir, '12', 'earlier')
  const moved = cli(dir, '12', 'later', 'shifted')
  assert.match(old.stdout, /B 2.1 第 5 页/)
  assert.match(moved.stdout, /B 2.2 第 6 页/)
  const saved = JSON.parse(
    readFileSync(join(dir, '.runs/shelf/later.json'))
  )
  assert.deepEqual(
    saved.reads.map((receipt) => receipt.page),
    [2, 1, 6]
  )
  assert.equal(saved.metrics.delta, 4000)
  assert.match(
    cli(dir, '12', 'earlier', 'shifted').stdout,
    /B 2.1 第 5 页/
  )
})
