import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const chapter = process.argv[2]
if (!/^(0[1-9]|1[0-2])$/.test(chapter ?? '')) {
  throw Error('请输入两位章号，例如 02')
}
const tests = ['test/book.test.mjs']
if (chapter === '02') tests.push('test/notes.test.mjs')
const result = spawnSync(
  process.execPath,
  ['--test', '--test-name-pattern=^' + chapter + ' ', ...tests],
  {
    cwd: fileURLToPath(new URL('.', import.meta.url)),
    stdio: 'inherit',
  }
)
if (result.error) throw result.error
process.exitCode = result.status ?? 1
