import assert from 'node:assert/strict'
import {
  createMemoryStore,
} from '../examples/research-workbench/src/memory.mjs'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
const dir = await mkdtemp(join(tmpdir(), 'pref-'))
try {
  let store = await createMemoryStore(dir)
  const put = (sequence, summary, ref) =>
    store.commit({
      operationId: 'save' + sequence,
      operation: 'save',
      summary,
      sourceMessageId: 'line' + sequence,
      targetRef: ref,
    })
  await put(1, '会议纪要先给结论')
  const [left] = await store.search('会议纪要')
  const [right] = await store.search('会议纪要')
  console.log(
    left.familyId === right.familyId,
    left.targetRef === right.targetRef
  )
  const update = await put(2, '会议纪要先列争议', left.targetRef)
  store = await createMemoryStore(dir)
  assert.deepEqual(
    await put(2, '会议纪要先列争议', left.targetRef),
    update
  )
  const remove = (ref) =>
    store.commit({
      operationId: 'forget3',
      operation: 'forget',
      sourceMessageId: 'line3',
      targetRef: ref,
    })
  await assert.rejects(remove(right.targetRef), /Stale/)
  const [current] = await store.search('会议纪要')
  console.log(current.version, current.summary)
  await remove(current.targetRef)
  assert.deepEqual(await store.recall('会议纪要'), [])
} finally {
  await rm(dir, { recursive: true })
}
