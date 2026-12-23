import assert from 'node:assert/strict'
import { followup } from '../10.mjs'
const db = followup(':memory:')
const label = ({ answer, result }) =>
  result ? '可打开报告' : answer ? '已收到，等待计算' : '需要回答'
try {
  db.ask('monday', 'log')
  db.ask('tuesday', 'log')
  const receipts = []
  const show = () =>
    console.log(
      ['monday', 'tuesday'].map((id) => [id, label(db.get(id))])
    )
  function deliver(id) {
    const status = db.receive(id, 'log', '只看免费版')
    if (id === 'monday' && status === 'accepted') return
    receipts.push({ id, status })
  }
  show()
  deliver('monday')
  show()
  assert.equal(receipts.length, 0)
  assert.throws(() => db.apply('tuesday', 'log'), /missing/)
  deliver('monday')
  console.log(receipts)
  assert.equal(receipts[0].status, 'duplicate')
  assert.equal(db.apply('monday', 'log'), 1)
  assert.equal(db.apply('monday', 'log'), 0)
  show()
  assert.equal(db.get('tuesday').answer, null)
} finally {
  db.close()
}
