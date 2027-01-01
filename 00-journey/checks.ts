// Node.js 24. Run all cases or pass a single case name, e.g. node checks.ts keyword.
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

type Chunk = [number, number | null, string]
type Event = [number, 'progress' | 'answer']
const data = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8'))

function collect(parts: Chunk[]) {
  const slots = new Map<number, { id: number, body: string }>()
  for (const [pos, id, piece] of parts) {
    if (!slots.has(pos)) {
      if (id === null) throw Error('missing initial id')
      slots.set(pos, { id, body: '' })
    }
    const slot = slots.get(pos)!
    if (id !== null && slot.id !== id) throw Error('conflicting id')
    slot.body += piece
  }
  return Array.from(slots, ([pos, s]) => [pos, s.id, JSON.parse(s.body)])
}

const checks = {
  keyword() {
    const { query, cases } = data.keyword
    const oldRoute = (s: string) => s.includes('黄金') ? '查持仓' : '其他'
    assert.equal(oldRoute(query), '查持仓')
    const wrong = cases.filter(([q, want]: [string, string]) =>
      (q.includes('黄金') ? '历史行情' : '其他') !== want)
    assert.deepEqual(wrong, [cases[0], cases[2]])
    console.log(query, '→', oldRoute(query), '（误判）')
    console.log('一律查历史行情后仍然答错的题', wrong.map(([q]: string[]) => q))
  },
  evidence() {
    const { A, B, other } = data.evidence
    const compare = (b?: string[]) => b && A.filter((v: string) => b.includes(v))
    assert.deepEqual(compare(B), ['乙'])
    assert.equal(compare(), undefined)
    assert.deepEqual(compare(other), [])
  },
  fragments() {
    const [first, middle, last]: Chunk[] = data.fragments
    assert.deepEqual(collect([first, middle, last]), [[0,7,{ file:'样表', page:2 }],[1,8,{ page:3 }]])
    assert.throws(() => collect([last]), /missing initial id/)
    assert.throws(() => collect([first,[0,9,last[2]]]), /conflicting id/)
    assert.throws(() => collect([first]), SyntaxError)
  },
  context() {
    function repeats(rows: string[][]) {
      const all = rows.flat()
      return all.length - new Set(all).size
    }
    const rows = data.context
    assert.equal(repeats(rows), 3)
    assert.equal(repeats([...rows, rows.at(-1)]), 6)
  },
  followup() {
    type Entry = {menu?: string[], choice?: number, result?: string}
    function other(history: Entry[]) {
      const list = history.find(h => h.menu)?.menu
      const choice = history.find(h => h.choice)?.choice
      return list && (choice === 1 || choice === 2) ? list[2-choice] : 'ask'
    }
    for (const menu of data.followup) {
      const log = [{menu}, {choice:2}, {result:menu[1]}]
      assert.equal(other(log.slice(1)), 'ask')
      assert.equal(other(log), menu[0])
      assert.equal(other([{menu},{choice:1}]), menu[1])
      assert.equal(other(log.slice(0,2)), menu[0])
    }
  },
  wait() {
    const times = (events: Event[]) => ({
      first:events[0][0], answer:events.find(([,kind]) => kind === 'answer')?.[0]
    })
    const solo = times(data.wait.solo), busy = times(data.wait.busy)
    assert(busy.first < solo.first && busy.answer! > solo.answer!)
    assert.equal(times(data.wait.busy.slice(0,1)).answer, undefined)
  },
  alert_queue() {
    function ahead(automatic: boolean) {
      const queue: string[] = [], notices = new Set<number>()
      for (let id = 0; id < data.alert_queue; id++) {
        notices.add(id)
        if (automatic) queue.push('extra')
      }
      queue.push('chat', 'subscribed')
      return [notices.size, queue.indexOf('chat'), queue.at(-1)]
    }
    assert.deepEqual(ahead(true), [40,40,'subscribed'])
    assert.deepEqual(ahead(false), [40,0,'subscribed'])
  },
  silent() {
    const run = ([day, mute, on]: [number, number, boolean]) => [on, on && day !== mute]
    assert.deepEqual(data.silent.map(run), [[true,false],[true,true],[false,false]])
  },
  paraphrase() {
    const qs: string[] = data.paraphrase
    const score = (replies: Record<string,string>) =>
      [qs.filter(q => replies[q] === 'cost').length, qs.length]
    assert.deepEqual(score({[qs[0]]:'cost',[qs[1]]:'ask'}), [1,2])
    assert.deepEqual(score({[qs[0]]:'cost'}), [1,2])
    assert.deepEqual(score({[qs[0]]:'cost',[qs[1]]:'cost'}), [2,2])
  },
  partial_write() {
    const root = mkdtempSync(join(tmpdir(), 'journey-'))
    try {
      const [body, source, recovered] = ['body','source','source-2'].map(n => join(root,n))
      const [report, old, fresh] = data.partial_write
      writeFileSync(source, old)
      writeFileSync(body, report)
      assert.throws(() => writeFileSync(source, fresh, {flag:'wx'}), {code:'EEXIST'})
      writeFileSync(recovered, fresh, {flag:'wx'})
      assert.deepEqual([body,source,recovered].map(f => readFileSync(f,'utf8')), data.partial_write)
    } finally {
      rmSync(root, {recursive:true, force:true})
    }
  },
  download() {
    const allowed = new Set<string>()
    const canRead = (user: string, [owner, expiry]: [string,number], now: number) =>
      user === owner && allowed.has(user) && now < expiry
    const ticket = data.download
    assert(!canRead('A',ticket,20))
    allowed.add('A')
    allowed.add('B')
    assert(!canRead('B',ticket,20))
    assert(!canRead('A',ticket,70))
    assert(canRead('A',['A',130],70))
  },
  rounds() {
    function replay([limit, missing]: [number,boolean]) {
      const left = new Set([1,2,3,4])
      let turn = 0
      while (turn < limit - 1 && left.size) {
        const id = Math.min(++turn, 4)
        if (!(missing && id === 4)) left.delete(id)
      }
      return [turn + 1, [...left]]
    }
    assert.deepEqual(data.rounds.map(replay), [[4,[4]], [12,[4]], [5,[]]])
  }
}

assert.deepEqual(Object.keys(data).sort(), Object.keys(checks).sort())
const name = process.argv[2]
const selected = Object.entries(checks).filter(([key]) => !name || key === name)
assert(selected.length, '未知练习，请查看 README.md')
for (const [key, run] of selected) {
  run()
  console.log('OK', key)
}
console.log('通过', selected.length, '项检查')
