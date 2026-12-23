import { Client } from '@modelcontextprotocol/client'
import {
  StdioClientTransport,
} from '@modelcontextprotocol/client/stdio'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { A, B } from '../../02.mjs'
import { readAs } from '../../03.mjs'
const client = new Client(
  { name: 'book', version: '1.0.0' },
  { versionNegotiation: { mode: { pin: '2026-07-28' } } }
)
const transport = new StdioClientTransport({
  // 用运行客户端的同一份 Node
  command: process.execPath,
  args: [
    // 把文件网址转成本机路径
    fileURLToPath(new URL('book-server.mjs', import.meta.url)),
  ],
  env: {},
})
try {
  await client.connect(transport)
  for (const book of [A, B])
    for (const page of [0, 2, 99]) {
      const args = { book, page }
      const response = await client.callTool({
        name: 'read_page',
        arguments: args,
      })
      const received = JSON.parse(response.content[0].text)
      assert.deepEqual(received, readAs(new Set([A]), args))
      console.log(book, page, received.error ?? received.value.text)
    }
} finally {
  await client.close()
}
