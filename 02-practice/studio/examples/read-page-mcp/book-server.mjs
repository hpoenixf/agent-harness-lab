import { McpServer } from '@modelcontextprotocol/server'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import * as z from 'zod/v4'
import { readAs } from '../../03.mjs'
import { A } from '../../02.mjs'
serveStdio(() => {
  const server = new McpServer({ name: 'reader', version: '1.0.0' })
  server.registerTool(
    'read_page',
    {
      description: '只读本次获准手册的一页',
      inputSchema: z
        .object({ book: z.string(), page: z.number().int() })
        .strict(),
    },
    async (args) => {
      const result = readAs(new Set([A]), args)
      return {
        isError: Boolean(result.error),
        content: [{ type: 'text', text: JSON.stringify(result) }],
      }
    }
  )
  return server
})
