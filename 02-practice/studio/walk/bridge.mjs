import assert from 'node:assert/strict'
import { B, moved } from '../02.mjs'
import { readAs } from '../03.mjs'
import { buildIndex, search } from '../05.mjs'

const grant = new Set([B])
const library = { [B]: moved[B] }
const hits = search(buildIndex(library), ['导出'])
const ref = hits.find((hit) => hit.text.startsWith('导出：'))
const args = { book: ref.book, page: ref.page }

const wrong = readAs(grant, args)
assert.equal(wrong.error, 'page unavailable')
const right = readAs(grant, args, library)
assert.equal(right.value.version, ref.version)
assert.equal(right.value.text, ref.text)
console.log(wrong.error, right.value.version, right.value.page)
