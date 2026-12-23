import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { save, compare, pageOf } from './01.mjs'
import { A, B } from './02.mjs'

// 返回尚未监听的 HTTP 服务。报告从 dir 读，网页从模块旁读。
export function reader(dir) {
  const html = readFileSync(new URL('reader.html', import.meta.url))
  return createServer((req, res) => {
    const send = (type, data, status = 200) => {
      res.writeHead(status, {
        'Content-Type': type + '; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      })
      res.end(data)
    }
    if (req.method !== 'GET') return send('text/plain', '只读', 405)
    const [path, query] = req.url.split('?')
    if (path === '/') return send('text/html', html)
    try {
      const ids = readdirSync(dir).filter((filename) =>
        /^[a-z][a-z0-9-]{0,50}\.json$/.test(filename)
      )
      if (path === '/reports')
        return send('application/json', JSON.stringify(ids))
      const [, area, id, index] = path.split('/')
      if (ids.includes(id)) {
        const bytes = readFileSync(join(dir, id))
        // 按文件内容算摘要，供下次核对
        const copy = createHash('sha256')
          .update(bytes)
          .digest('hex')
        // 从网址的问号后面取出摘要
        const expected = new URLSearchParams(query).get('copy')
        if (expected !== null && expected !== copy)
          return send(
            'text/plain',
            '文件已更换，请重新打开报告',
            409
          )
        res.setHeader('X-Report-Copy', copy)
        if (area === 'file')
          res.setHeader(
            'Content-Disposition',
            'attachment; filename=' + id
          )
        if (area === 'file' || area === 'report')
          return send('application/json', bytes)
        const ref = JSON.parse(bytes).sources?.[Number(index) - 1]
        if (area === 'note' && ref)
          return send('application/json', JSON.stringify(ref))
      }
    } catch {
      return send('text/plain', '报告暂不可读', 500)
    }
    send('text/plain', '找不到该版本', 404)
  })
}
// 在 dir 准备 first.json。同名文件内容不同就停下。
export function baseline(dir) {
  const report = compare(pageOf(A, 2), pageOf(B, 2))
  try {
    save(dir, 'first', report)
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    const old = readFileSync(join(dir, 'first.json'), 'utf8')
    if (old !== JSON.stringify(report, null, 2))
      throw Error('请保留旧报告，换一个书架目录')
  }
}
if (import.meta.main) {
  const dir = process.argv[2] ?? '.runs/shelf'
  baseline(dir)
  const server = reader(dir)
  server.listen(0, '127.0.0.1', () =>
    console.log('http://127.0.0.1:' + server.address().port)
  )
}
