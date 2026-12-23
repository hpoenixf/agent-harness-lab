import assert from 'node:assert/strict'
import {
  constants,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
} from 'node:fs'
import { fileURLToPath } from 'node:url'
import { assertSupportedNode } from '../studio/scripts/node-version.mjs'

const challenges = {
  budget: {
    hint: '第 4 章。让第二个任务在第一个 await 期间查看余额。',
    async check({ dispatch }) {
      for (const limit of [0, 1, 2, 3]) {
        const reads = []
        const left = await dispatch(limit, async (book) =>
          reads.push(book)
        )
        assert.deepEqual(
          reads,
          ['A', 'B'].slice(0, limit),
          '实际发出的读页请求'
        )
        assert.equal(left, Math.max(0, limit - 2))
      }
    },
  },
  late: {
    hint: '第 7 章。给每一次点击编号，在成功和失败两条路径上检查当前编号。',
    async check({ viewer }) {
      for (const fail of [false, true]) {
        const seen = []
        const open = viewer((title) => seen.push(title))
        const old = Promise.withResolvers()
        const pending = open(old.promise)
        await open(Promise.resolve('新版'))
        if (fail) old.reject(Error('旧请求断线'))
        else old.resolve('旧版')
        await pending
        assert.deepEqual(seen, ['新版'], '旧回信污染了新页面')
        await open(Promise.reject(Error('当前请求断线')))
        assert.equal(seen.at(-1), '加载失败')
      }
    },
  },
  owner: {
    hint: '第 8 章。在 10 毫秒接手后，新旧进程看到的是同一个新期限。',
    check({ canFinish }) {
      const job = { state: 'running', owner: '乙', until_ms: 20 }
      assert.equal(
        canFinish(job, '甲', 11),
        false,
        '甲的旧票竟能在第 11 毫秒提交'
      )
      assert.equal(canFinish(job, '乙', 11), true)
      assert.equal(canFinish(job, '乙', 20), false)
      assert.equal(
        canFinish({ ...job, state: 'stopped' }, '乙', 12),
        false
      )
    },
  },
  scope: {
    hint: '第 2、3 章。只允许 read_note 的唯一参数 topic 取 move。在读原文前判断。',
    check({ handle }) {
      const reads = []
      const read = (topic) => {
        reads.push(topic)
        return '原文'
      }
      for (const name of ['switch', 'move']) {
        const path = new URL(
          '../studio/records/' + name + '.json',
          import.meta.url
        )
        const [turn] = JSON.parse(readFileSync(path, 'utf8'))
        handle(turn.raw.message.tool_calls[0].function, read)
      }
      handle(
        {
          name: 'read_note',
          arguments: { topic: 'move', extra: true },
        },
        read
      )
      handle({ name: 'save', arguments: { topic: 'move' } }, read)
      assert.deepEqual(reads, ['move'], '查看实际读过哪些资料')
    },
  },
}
assertSupportedNode()
const name = process.argv[2]
if (!Object.hasOwn(challenges, name)) {
  console.error(
    '请选择一道故障题：' + Object.keys(challenges).join('、')
  )
  process.exit(1)
}
const dir = new URL('../mine/challenges/', import.meta.url)
const file = new URL(name + '.mjs', dir)
mkdirSync(dir, { recursive: true })
if (!existsSync(file)) {
  copyFileSync(
    new URL(name + '.mjs', import.meta.url),
    file,
    constants.COPYFILE_EXCL
  )
  console.log('这是故意写错的版本。修好副本，再运行同一命令。')
}
console.log(fileURLToPath(file))
try {
  await challenges[name].check(await import(file))
  console.log('✓ 修复通过')
} catch (error) {
  console.error('✗', error.message)
  if (error instanceof assert.AssertionError) {
    console.error('预期', error.expected, '实际', error.actual)
  }
  console.error('提示：' + challenges[name].hint)
  process.exitCode = 1
}
