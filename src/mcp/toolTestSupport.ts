import { expect } from 'vitest'
import { handleMcp } from './endpoint'
import { mcpPost, rpc } from './testSupport'

export type Block = { type: string; text?: string; data?: string; mimeType?: string }

/** Call a tool through the real endpoint. `json` parses the first text block. */
export async function callTool(token: string, name: string, args: Record<string, unknown> = {}) {
  const res = await handleMcp(mcpPost(token, rpc('tools/call', { name, arguments: args })))
  expect(res.status).toBe(200)
  const { result } = await res.json()
  const content = result.content as Block[]
  const first = content[0]?.text ?? ''
  return {
    isError: Boolean(result.isError),
    content,
    text: first,
    json: () => JSON.parse(first),
  }
}
