import { fork } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { queue } from '../08.mjs'

// 子进程用它给父进程发消息
if (process.send) {
  const jobs = queue(process.argv[2])
  // 只接一次裁判的发令消息
  process.once('message', () => {
    const ticket = jobs.take('duet', 100, 10)
    jobs.close()
    process.send({ pid: process.pid, ticket })
    process.disconnect()
  })
  process.send('ready')
} else {
  const dir = mkdtempSync(join(tmpdir(), 'duet-'))
  const file = join(dir, 'tasks.db')
  const jobs = queue(file)
  const kids = []
  try {
    jobs.submit('duet')
    const ready = Promise.withResolvers()
    function runWorker() {
      return new Promise((resolve, reject) => {
        // 另起一个进程运行同一份脚本
        const child = fork(new URL(import.meta.url), [file])
        let response
        child.on('error', reject)
        child.on('exit', (code) =>
          code === 0 && response
            ? resolve(response)
            : reject(Error('child'))
        )
        child.on('message', (message) => {
          if (message !== 'ready') {
            response = message
            return
          }
          kids.push(child)
          if (kids.length === 2) ready.resolve()
          ready.promise.then(() => child.send('claim'))
        })
      })
    }
    const results = await Promise.all([runWorker(), runWorker()])
    console.table(results)
    const winners = results.filter((result) => result.ticket)
    assert.equal(winners.length, 1)
    const former = winners[0].ticket
    assert.equal(jobs.take('duet', 109), null)
    const next = jobs.take('duet', 110)
    assert.ok(next)
    assert.equal(jobs.finish('duet', former, 111, 'old'), 0)
    assert.equal(jobs.finish('duet', next, 111, 'new'), 1)
    assert.equal(JSON.parse(jobs.get('duet').body), 'new')
  } finally {
    for (const kid of kids) if (kid.connected) kid.disconnect()
    jobs.close()
    rmSync(dir, { recursive: true })
  }
}
