import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
// 用 SQLite 文件打开偏好记录。按 scope 存取，用完调用 close()。
export function notebook(file) {
  // 打开本地数据库，同步执行读写
  const db = new DatabaseSync(file)
  db.exec(
    `CREATE TABLE IF NOT EXISTS pref(
      scope TEXT PRIMARY KEY, source TEXT
    )`
  )
  return {
    remember(scope, source) {
      if (!source.trim()) throw Error('source required')
      // 两个问号按顺序填入下面两个值
      db.prepare('INSERT OR REPLACE INTO pref VALUES(?,?)').run(
        scope,
        source
      )
    },
    forget(scope) {
      db.prepare('DELETE FROM pref WHERE scope=?').run(scope)
    },
    prepare(scope, task, language = '中文') {
      const saved = db
        .prepare('SELECT source FROM pref WHERE scope=?')
        .get(scope)
      return {
        task,
        language,
        conclusionFirst: Boolean(saved),
        source: saved?.source,
      }
    },
    close() {
      db.close()
    },
  }
}
if (import.meta.main) {
  mkdirSync('.runs', { recursive: true })
  const preferences = notebook('.runs/notes.sqlite')
  preferences.remember('desk', '以后请把结论写在前面')
  console.log(preferences.prepare('desk', '比较格式', '英文'))
  console.log(preferences.prepare('desk', '核对费用'))
  preferences.forget('desk')
  console.log(preferences.prepare('desk', '再比较一次'))
  preferences.close()
}
