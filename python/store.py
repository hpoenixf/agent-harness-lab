"""第 13、16～18 章。一个本机目录对应一个 Run，所有副作用写入同一份 SQLite。"""
from contextlib import contextmanager
import json
from pathlib import Path
import sqlite3
import time
from uuid import uuid4

from materials import A, B, encode


class Paused(Exception):
    pass


class Store:
    def __init__(self, directory, *, create=False, live=False, task=None,
                 grant=(A, B), model_limit=24, tool_limit=80):
        path = Path(directory) / "python.sqlite"
        if create:
            path.parent.mkdir(parents=True, exist_ok=True)
        self.db = sqlite3.connect(path.resolve().as_uri() + ("?mode=rwc" if create else "?mode=rw"),
                                  uri=True, isolation_level=None)
        self.owner = uuid4().hex
        self.epoch = None
        if create:
            self.db.executescript("""
                PRAGMA journal_mode=WAL;
                CREATE TABLE IF NOT EXISTS records(kind TEXT, id TEXT, body TEXT, PRIMARY KEY(kind,id));
                CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY, body TEXT);
                CREATE TABLE IF NOT EXISTS lease(id INTEGER PRIMARY KEY, owner TEXT, epoch INTEGER, expires REAL);
                INSERT OR IGNORE INTO lease VALUES (1,'',0,0);
            """)
            with self.write(check=False):
                if not self.get("run"):
                    self.put("run", dict(id=uuid4().hex, grant=list(grant), live=live,
                             task=task or "比较两版手册的导出格式和上限，先列限制，保存一份有出处的报告。",
                             remaining=dict(modelRequests=model_limit, toolCalls=tool_limit), status="ready"))

    def get(self, kind, key="main"):
        row = self.db.execute("SELECT body FROM records WHERE kind=? AND id=?", (kind, key)).fetchone()
        return json.loads(row[0]) if row else None

    def all(self, kind):
        return [json.loads(row[0]) for row in self.db.execute(
            "SELECT body FROM records WHERE kind=? ORDER BY rowid", (kind,))]

    def put(self, kind, value, key="main"):
        self.db.execute("INSERT INTO records VALUES (?,?,?) ON CONFLICT(kind,id) DO UPDATE SET body=excluded.body",
                        (kind, key, encode(value)))

    def record(self, kind, **fields):
        self.db.execute("INSERT INTO events(body) VALUES (?)",
                        (encode(dict(type=kind, time=time.time(), **fields)),))

    def events(self):
        return [dict(json.loads(body), seq=seq) for seq, body in
                self.db.execute("SELECT seq,body FROM events ORDER BY seq")]

    def lease(self):
        return self.db.execute("SELECT owner,epoch,expires FROM lease WHERE id=1").fetchone()

    @contextmanager
    def write(self, *, check=True):
        self.db.execute("BEGIN IMMEDIATE")
        try:
            if check:
                owner, epoch, until = self.lease()
                if (owner, epoch) != (self.owner, self.epoch) or until <= time.time():
                    raise Paused("租约已失效，停止写入")
                self.db.execute("UPDATE lease SET expires=? WHERE id=1", (time.time() + 10,))
            yield
            self.db.commit()
        except BaseException:
            self.db.rollback()
            raise

    def claim(self):
        with self.write(check=False):
            _, epoch, until = self.lease()
            run = self.get("run")
            if run["status"] in ("cancelled", "completed"):
                raise Paused(run["status"])
            if until > time.time():
                raise Paused("另一进程的租约尚未到期")
            self.epoch = epoch + 1
            self.db.execute("UPDATE lease SET owner=?,epoch=?,expires=? WHERE id=1",
                            (self.owner, self.epoch, time.time() + 10))
            self.put("run", dict(run, status="running"))
            self.record("claimed", epoch=self.epoch)

    def release(self):
        self.db.execute("UPDATE lease SET expires=0 WHERE owner=? AND epoch=?", (self.owner, self.epoch))

    def cancel(self):
        with self.write(check=False):
            run = self.get("run")
            if run["status"] not in ("cancelled", "completed"):
                self.put("run", dict(run, status="cancelled"))
                self.db.execute("UPDATE lease SET epoch=epoch+1,expires=0")
                self.record("cancelled")

    def charge(self, category, count=1):
        run = self.get("run")
        if type(count) is not int or count < 1 or run["remaining"][category] < count:
            raise Paused("额度不足：" + category)
        run["remaining"][category] -= count
        self.put("run", run)

    def remember(self, text, target=None):
        prior = self.get("memory")
        if target != (prior["version"] if prior else None):
            raise ValueError("旧的记忆版本不能覆盖新记录")
        row = dict(version=(target or 0) + 1, summary=text, forgotten=text is None)
        self.put("memory", row)
        self.record("memory-version", version=row["version"], forgotten=row["forgotten"])
        return row
