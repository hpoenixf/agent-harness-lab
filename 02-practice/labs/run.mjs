import { existsSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { chapters } from './chapters.mjs'
import { assertSupportedNode } from '../studio/scripts/node-version.mjs'

const base = fileURLToPath(new URL('../', import.meta.url))
const [action, chapter] = process.argv.slice(2)
const target = action === 'reference' ? 'studio' : 'mine'
const dir = join(base, target)

function stop(message) {
  console.error(message)
  process.exit(1)
}

function run(files, pattern) {
  const args = [
    '--test',
    '--test-reporter=spec',
    '--test-timeout=15000',
  ]
  if (pattern) args.push('--test-name-pattern=' + pattern)
  const result = spawnSync(process.execPath, [...args, ...files], {
    cwd: dir,
    stdio: 'inherit',
    timeout: 60000,
  })
  if (result.error) throw result.error
  if (result.status !== 0) {
    if (chapters[chapter])
      console.error('提示：' + chapters[chapter].hint)
    process.exit(1)
  }
}

assertSupportedNode()
if (!['lab', 'check', 'reference'].includes(action))
  stop('未知命令')
if (!existsSync(dir)) stop('请先在仓库根目录运行 npm run setup。')
if (chapter === 'graduation' && action !== 'lab') {
  const files = [
    'material',
    'rules',
    'review',
    'advisor',
    'proposal',
    'plan',
  ]
  for (const name of files) {
    const file = 'theatre/' + name + '.mjs'
    if (!existsSync(join(dir, file)))
      stop('请完成 ' + target + '/' + file)
  }
  console.log('毕业设计 · ' + dir)
  run(
    ['theatre', 'advisor', 'proposal', 'replay', 'handover'].map(
      (name) => 'theatre/' + name + '.test.mjs'
    )
  )
} else {
  if (!Object.hasOwn(chapters, chapter)) {
    for (const [id, lab] of Object.entries(chapters).sort())
      console.log(id, lab.title)
    stop('使用两位章号，例如 npm run check -- 04。')
  }
  const lab = chapters[chapter]
  const file = join(dir, chapter + '.mjs')
  console.log(chapter, lab.title, '·', file)
  if (action === 'lab') {
    console.log(lab.task)
    console.log('需要导出：' + lab.start)
    if (!existsSync(file)) {
      const lines = [
        lab.title,
        lab.task,
        ...lab.start.split(/, (?=\w+\()/),
      ]
      writeFileSync(
        file,
        lines.map((line) => '// ' + line).join('\n') + '\n',
        { flag: 'wx' }
      )
    } else console.log('已有文件保持原样。')
    console.log(
      '写完后在仓库根目录运行 npm run check -- ' + chapter
    )
  } else {
    const needed = new Set()
    function collect(id) {
      for (const prior of chapters[id].needs ?? []) collect(prior)
      needed.add(id)
    }
    collect(chapter)
    const missing = [...needed].filter(
      (id) => !existsSync(join(dir, id + '.mjs'))
    )
    if (missing.length) {
      stop(
        '缺少 ' +
          target +
          ' 下的 ' +
          missing.map((id) => id + '.mjs').join('、') +
          '。请先运行 npm run lab -- ' +
          missing[0] +
          ' 并完成练习。'
      )
    }
    run([resolve(base, 'labs', 'accept.mjs')], '^' + chapter + ' ')
  }
}
