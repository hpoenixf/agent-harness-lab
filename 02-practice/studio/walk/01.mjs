import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import {
  createSourceStore,
} from '../examples/research-workbench/src/sources.mjs'
import { pageOf } from '../01.mjs'
// 在系统临时目录里新建一个文件夹
const dir = await mkdtemp(join(tmpdir(), 'read-'))
try {
  const store = await createSourceStore(dir)
  const { book, ...page } = pageOf('manual-b-v2', 2)
  const first = { ...page, documentId: book, readId: 'desk/r1' }
  const original = await store.put(first)
  const retry = await store.put(first)
  const secondRead = await store.put({
    ...first,
    readId: 'desk/r2',
  })
  console.log(
    original.id === retry.id,
    original.id === secondRead.id,
    original.hash === secondRead.hash
  )
  // 逐项核对两个对象的内容
  assert.deepEqual(original, retry)
  assert.notEqual(original.id, secondRead.id)
  assert.equal(original.hash, secondRead.hash)
  // 这次异步写入应该失败
  await assert.rejects(
    store.put({ ...first, page: 3 }),
    /cannot be reused/
  )
  const reopened = await createSourceStore(dir)
  assert.equal((await reopened.list()).length, 2)
  assert.equal(Object.hasOwn(original, 'text'), false)
  assert.equal((await reopened.get(original.id)).text, page.text)
  console.log((await reopened.get(original.id)).text)
} finally {
  await rm(dir, { recursive: true })
}
