import { DatabaseSync } from 'node:sqlite'
import { difference, exportBoth } from './09.mjs'
import { pageOf } from './01.mjs'
import { A, B } from './02.mjs'
import { mkdirSync } from 'node:fs'
// 打开追问库。receive 记录回答，apply 返回本次写入结果的行数。
export function followup(file) {
  const db = new DatabaseSync(file)
  db.exec(`PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS request(
      question TEXT PRIMARY KEY, task TEXT,
      prompt TEXT, answer TEXT, result TEXT)`)
  const get = (id) =>
    db.prepare('SELECT * FROM request WHERE question=?').get(id)
  return {
    get,
    ask(id, task) {
      db.prepare(
        `INSERT OR IGNORE INTO request VALUES(?,?,?,NULL,NULL)`
      ).run(id, task, '要比较哪一种版本？')
      if (get(id).task !== task) throw Error('identity conflict')
    },
    receive(id, task, answer) {
      if (answer !== '只看免费版') throw Error('本例只处理免费版')
      const changed = db
        .prepare(
          `UPDATE request SET answer=? WHERE question=?
        AND task=? AND answer IS NULL`
        )
        .run(answer, id, task).changes
      const old = get(id)
      if (!old || old.task !== task || old.answer !== answer)
        throw Error('reply mismatch')
      return changed ? 'accepted' : 'duplicate'
    },
    apply(id, task) {
      const row = get(id)
      if (!row || row.task !== task || !row.answer)
        throw Error('reply missing')
      if (row.result) return 0
      const metrics = difference(pageOf(A, 4), pageOf(B, 4))
      const result = JSON.stringify({
        metrics,
        ...exportBoth(metrics),
      })
      return db
        .prepare(
          `UPDATE request SET result=? WHERE question=? AND task=?
        AND answer=? AND result IS NULL`
        )
        .run(result, id, task, row.answer).changes
    },
    close() {
      db.close()
    },
  }
}
if (import.meta.main) {
  mkdirSync('.runs', { recursive: true })
  const requests = followup('.runs/replies.sqlite')
  const [action, id = 'q1', task = 'comparison-1'] =
    process.argv.slice(2)
  try {
    if (action === 'ask') requests.ask(id, task)
    if (action === 'reply')
      console.log(requests.receive(id, task, '只看免费版'))
    if (action === 'apply') console.log(requests.apply(id, task))
    console.log(requests.get(id))
  } finally {
    requests.close()
  }
}
