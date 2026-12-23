import test from 'node:test'
import assert from 'node:assert/strict'
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { chapters } from '../labs/chapters.mjs'

function sandbox(t) {
  const root = mkdtempSync(join(tmpdir(), 'lab with spaces-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const project = fileURLToPath(new URL('../../', import.meta.url))
  for (const part of [
    '02-practice',
    'shared',
    'examples/research-workbench',
    'scripts/node-version.mjs',
  ]) {
    cpSync(join(project, part), join(root, part), {
      recursive: true,
      filter: (file) =>
        !/(^|[/\\])(mine|node_modules|\.runs|\.env[^/\\]*)([/\\]|$)/.test(
          file
        ),
    })
  }
  const base = join(root, '02-practice')
  function run(expected, file, ...args) {
    const { NODE_TEST_CONTEXT, ...env } = process.env
    const result = spawnSync(process.execPath, [file, ...args], {
      env: { ...env, NO_COLOR: '1' },
      cwd: base,
      encoding: 'utf8',
      timeout: 30000,
    })
    const output = result.stdout + result.stderr
    if (result.error) throw result.error
    assert.equal(result.status, expected, output)
    return output
  }
  const mine = join(base, 'mine')
  const studio = join(base, 'studio')
  function fill(name) {
    copyFileSync(join(studio, name), join(mine, name))
  }
  return { run, mine, fill }
}

test('空目录开始，缺章、写错、改对和重复初始化', (t) => {
  const { run, mine, fill } = sandbox(t)
  assert.match(run(1, 'labs/run.mjs', 'check', '01'), /setup/)
  run(0, 'starter/setup.mjs')
  assert.match(run(0, 'mine/try.mjs'), /Markdown 和 PDF/)
  assert.equal(existsSync(join(mine, '01.mjs')), false)
  assert.equal(
    existsSync(join(mine, 'theatre', 'rules.mjs')),
    false
  )
  assert.match(
    run(1, 'labs/run.mjs', 'check', '04'),
    /01.mjs、02.mjs、03.mjs、04.mjs/
  )
  run(0, 'labs/run.mjs', 'lab', '01')
  const file = join(mine, '01.mjs')
  writeFileSync(
    file,
    'export function pageOf() { throw Error("故意改错") }'
  )
  run(0, 'starter/setup.mjs')
  run(0, 'labs/run.mjs', 'lab', '01')
  assert.match(readFileSync(file, 'utf8'), /故意改错/)
  assert.match(run(1, 'labs/run.mjs', 'check', '01'), /故意改错/)
  assert.match(
    run(0, 'labs/run.mjs', 'reference', '01'),
    /01 第 2 页/
  )
  fill('01.mjs')
  assert.match(run(0, 'labs/run.mjs', 'check', '01'), /01 第 2 页/)
  assert.equal(existsSync(join(mine, '02.mjs')), false)
  assert.equal(existsSync(join(mine, '.runs')), false)
  run(1, 'labs/run.mjs', 'lab', '../outside')
})

test('五章短线、十二章逐一验收和剧团毕业设计', (t) => {
  const { run, fill } = sandbox(t)
  run(0, 'starter/setup.mjs')
  const route = [
    '01',
    '02',
    '07',
    '09',
    '12',
    '03',
    '04',
    '05',
    '06',
    '08',
    '10',
    '11',
  ]
  assert.deepEqual(
    route.slice().sort(),
    Object.keys(chapters).sort()
  )
  for (const num of route) {
    run(0, 'labs/run.mjs', 'lab', num)
    fill(num + '.mjs')
    const result = run(0, 'labs/run.mjs', 'check', num)
    assert.match(result, new RegExp('✔ ' + num + ' '))
    assert.ok(
      [...result.matchAll(/✔ (\d\d) /g)].every(
        (hit) => hit[1] === num
      )
    )
  }
  run(1, 'labs/run.mjs', 'check', 'graduation')
  for (const name of [
    'rules',
    'review',
    'advisor',
    'proposal',
    'plan',
  ])
    fill('theatre/' + name + '.mjs')
  run(0, 'labs/run.mjs', 'check', 'graduation')
})

test('故障题先失败，修复后用同一条命令通过，不改写读者副本', (t) => {
  const { run, mine } = sandbox(t)
  const fixes = {
    budget: [
      'await read(book)\n    remaining--',
      'remaining--\n    await read(book)',
    ],
    owner: [
      'now < job.until_ms',
      'job.owner === ticket && now < job.until_ms',
    ],
    scope: [
      'return read(call.arguments.topic)',
      "if (Object.keys(call.arguments).length === 1 && call.arguments.topic === 'move') return read('move')",
    ],
    late: [
      'return async function open(request) {',
      'let seq = 0; return async function open(request) { const id = ++seq;',
    ],
  }
  for (const [name, [before, after]] of Object.entries(fixes)) {
    assert.match(run(1, 'challenges/run.mjs', name), /提示/)
    const file = join(mine, 'challenges', name + '.mjs')
    let code = readFileSync(file, 'utf8').replace(before, after)
    if (name === 'late')
      code = code.replaceAll('show(', 'if (id === seq) show(')
    writeFileSync(file, code)
    assert.match(run(0, 'challenges/run.mjs', name), /修复通过/)
  }
})
