import {
  constants,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
} from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { assertSupportedNode } from '../studio/scripts/node-version.mjs'

assertSupportedNode()
const base = fileURLToPath(new URL('../', import.meta.url))
const studio = join(base, 'studio')
const mine = join(base, 'mine')
let added = 0

function seed(from, file) {
  const target = join(mine, file)
  if (existsSync(target)) return
  mkdirSync(dirname(target), { recursive: true })
  copyFileSync(join(from, file), target, constants.COPYFILE_EXCL)
  added++
}

function material(folder) {
  for (const entry of readdirSync(join(studio, folder), {
    withFileTypes: true,
  })) {
    const file = join(folder, entry.name)
    if (
      entry.isDirectory() &&
      !entry.name.startsWith('.') &&
      entry.name !== 'node_modules'
    )
      material(file)
    if (entry.isFile() && /\.(mjs|json)$/.test(file))
      seed(studio, file)
  }
}

for (const folder of ['examples', 'records']) material(folder)
for (const file of [
  'scripts/node-version.mjs',
  'reader.html',
  'METHOD.md',
  'theatre/material.mjs',
  'theatre/live.json',
])
  seed(studio, file)
for (const file of readdirSync(join(studio, 'theatre'))) {
  if (file.endsWith('.test.mjs'))
    seed(studio, join('theatre', file))
}
seed(join(base, 'starter'), 'try.mjs')
mkdirSync(join(mine, 'walk'), { recursive: true })
console.log(
  '02-practice/mine 已就绪，新增',
  added,
  '个文件。已有文件保持原样。'
)
console.log(
  '在仓库根目录运行 node 02-practice/mine/try.mjs，再运行 npm run lab -- 01。'
)
