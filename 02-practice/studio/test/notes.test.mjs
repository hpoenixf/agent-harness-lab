import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { study, reviewDraft } from '../notes.mjs'

function load(name) {
  const path = new URL(
    '../records/' + name + '.json',
    import.meta.url
  )
  return JSON.parse(readFileSync(path, 'utf8'))
}

test('02 原始回执只读一次，未获准的主题不读', async () => {
  for (const name of ['move', 'switch']) {
    const turns = load(name)
    const question = turns[0].input.messages[1].content
    const next = async () => turns.shift().raw.message
    let reads = 0
    const result = await study(question, next, (topic) => {
      reads++
      assert.equal(topic, 'move')
      return turns[0].input.messages[3].content
    })
    assert.equal(turns.length, 0)
    assert.equal(reads, name === 'move' ? 1 : 0)
    assert.equal(
      result,
      name === 'move' ? '原句相符，待人复核' : '超出迁移资料范围'
    )
  }
})

test('02 没有引文、引文改字与答反是三件事', () => {
  const [, last] = load('quote')
  const draft = JSON.parse(last.raw.message.content)
  const source = last.input.messages[3].content
  assert.equal(reviewDraft(draft, source), '缺少引文')
  assert.equal(
    reviewDraft({ answer: '不能', quote: '只装定稿。' }, source),
    '引文与原句不符'
  )
  const quote = '包里只装你眼前看到的字。'
  assert.equal(
    reviewDraft({ answer: '能', quote }, source),
    '原句相符，待人复核'
  )
})
