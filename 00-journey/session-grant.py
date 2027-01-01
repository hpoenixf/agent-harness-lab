"""Small synthetic example for chapter 5, no network or real portfolio."""
from tempfile import TemporaryDirectory
from pathlib import Path
import sqlite3, sys
from contextlib import closing

def connect():
    return sqlite3.connect(db)
def prepare():
    with closing(connect()) as c, c:
        c.executescript("""
        create table conversation(id integer primary key, owner text, account text, active int);
        insert into conversation values (12,'u','A',1),(13,'u','A',1),(14,'v','B',1);
        create table consent(owner text, account text, conversation int, action text, valid_until integer, revoked integer);
        create table positions(account text, fund text, shares int);
        insert into positions values ('A','甲',2000),('A','乙',800);
        """)
def read(req,conv,fund,*,allow=False,old=False,principal='u',account='A',action='读基金持仓明细',now=1):
    with closing(connect()) as c,c:
        owner=c.execute('select owner,account,active from conversation where id=?',(conv,)).fetchone()
        if not owner or owner!=(principal,account,1):
            return '拒绝',0,None
        # The old path kept consent on an object local to just one call.
        granted=False
        auth=(principal,account,conv,action)
        if allow:
            assert action=='读基金持仓明细'
            granted=True
            if not old:
                c.execute('insert into consent values(?,?,?,?,?,0)',auth+(100,))
        if not old:
            granted=bool(c.execute('select 1 from consent where owner=? and account=? and conversation=? and action=? and valid_until>? and revoked=0',auth+(now,)).fetchone())
        if not granted: return '需授权',0,None
        assert action=='读基金持仓明细'
        return '允许',1,c.execute('select shares from positions where account=? and fund=?',(account,fund)).fetchone()[0]
def check(name,actual,expected):
    print(name,actual)
    assert actual==expected
need=('需授权',0,None)
deny=('拒绝',0,None)
if __name__=='__main__':
    import subprocess
    if len(sys.argv)>1:
        db=sys.argv[1]
        check('32 new process',read(32,12,'甲'),('允许',1,2000))
    else:
        with TemporaryDirectory() as tmp:
            db=str(Path(tmp)/'example.sqlite')
            prepare()
            check('31 ask',read(31,12,'乙',old=True),need)
            check('31 allow',read(31,12,'乙',old=True,allow=True),('允许',1,800))
            check('32 old',read(32,12,'甲',old=True),need)
            check('31 new',read(31,12,'乙',allow=True),('允许',1,800))
            subprocess.run([sys.executable, __file__, db],check=True)
            check('33 another conversation',read(33,13,'甲'),need)
            check('34 other principal',read(34,12,'甲',principal='v'),deny)
            check('35 other account',read(35,12,'甲',account='B'),deny)
            check('36 another action',read(36,12,'甲',action='读交易流水'),need)
            check('37 expired',read(37,12,'甲',now=100),need)
            with closing(connect()) as c,c: c.execute("update consent set revoked=1")
            check('38 revoked',read(38,12,'甲'),need)
