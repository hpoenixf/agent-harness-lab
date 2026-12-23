import { existsSync } from 'node:fs'
import { supportsNodeVersion } from './scripts/node-version.mjs'

const recommendation = '建议选 Node.js 24 或 26 的长期支持版。'
if (
  typeof import.meta.main !== 'boolean' ||
  typeof Promise.withResolvers !== 'function'
) {
  console.error(
    process.version,
    '缺少 import.meta.main 或 Promise.withResolvers。',
    recommendation
  )
  process.exitCode = 1
} else if (!['02.mjs', '12.mjs', 'reader.html'].every(existsSync)) {
  console.error('请进入解压后的 02-practice/studio 目录，核对编号文件和 reader.html。')
  process.exitCode = 1
} else {
  console.log(process.version, '入口与异步接口可用。')
  if (!supportsNodeVersion(process.version)) {
    console.warn('部分配套示例另有版本限制。', recommendation)
  }
}
