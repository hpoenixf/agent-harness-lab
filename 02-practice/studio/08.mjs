import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { pair } from './04.mjs'

// 打开任务库。take 返回领取号或 null，finish 返回更新行数。
export function queue(path) {
  const db = new DatabaseSync(path)
  // 数据库忙时，最多等约三秒
  db.exec(`PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS job(id TEXT PRIMARY KEY, state TEXT,
      owner TEXT, until_ms INTEGER, body TEXT)`)
  const get = (id) =>
    db.prepare('SELECT * FROM job WHERE id=?').get(id)
  return {
    get,
    submit(id) {
      db.prepare(
        "INSERT OR IGNORE INTO job VALUES(?,'ready',NULL,0,NULL)"
      ).run(id)
    },
    take(id, now, ms = 10000) {
      // 每次尝试领取都生成一个随机编号
      const token = randomUUID()
      const update = db
        .prepare(
          `UPDATE job SET owner=?, until_ms=?, state='running'
        WHERE id=? AND (
          state='ready' OR (state='running' AND until_ms<=?)
        )`
        )
        .run(token, now + ms, id, now)
      // 看这次更新改了几行
      return update.changes ? token : null
    },
    finish(id, token, now, report) {
      return db
        .prepare(
          `UPDATE job SET body=?,state='saved'
        WHERE id=? AND state='running' AND owner=? AND until_ms>?`
        )
        .run(JSON.stringify(report), id, token, now).changes
    },
    cancel(id) {
      return db
        .prepare(
          `UPDATE job SET state='stopped'
        WHERE id=? AND state IN ('ready','running')`
        )
        .run(id).changes
    },
    close() {
      db.close()
    },
  }
}
if (import.meta.main) {
  mkdirSync('.runs', { recursive: true })
  const jobs = queue('.runs/jobs.sqlite')
  const [action, id = 'one', point] = process.argv.slice(2)
  try {
    const actions = ['submit', 'cancel', 'inspect', 'work']
    if (!actions.includes(action))
      throw Error('请核对任务命令和断点')
    if (point !== undefined) {
      const points = ['before', 'after']
      if (action !== 'work' || !points.includes(point))
        throw Error('请核对任务命令和断点')
    }
    if (action === 'submit') jobs.submit(id)
    if (action === 'cancel') jobs.cancel(id)
    if (action === 'work') {
      const token = jobs.take(id, Date.now())
      if (point && !token)
        throw Error('没有领到任务，本轮未触发中断。请换新编号')
      if (token) {
        // 设好退出码，清理完再退出
        if (point === 'before') process.exitCode = 75
        else {
          const report = await pair()
          const saved = jobs.finish(id, token, Date.now(), report)
          if (saved !== 1) throw Error('lost ownership')
          if (point === 'after') process.exitCode = 75
        }
      }
    }
    if (!process.exitCode) console.log(jobs.get(id))
  } finally {
    jobs.close()
  }
}
