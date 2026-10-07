import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { TOOLS } from './tools'
import { ToolContent, ToolError } from './tools/define'

const text = (value: unknown, isError = false) => ({ content: [{ type: 'text' as const, text: typeof value === 'string' ? value : JSON.stringify(value) }], isError })

/** One MCP server per request, with every tool in the registry. Add tools in `tools/index.ts`; nothing here changes. */
export function createMcpServer(): McpServer {
  const server = new McpServer({ name: 'wedding-gazette', version: '1.0.0' })
  for (const tool of TOOLS) {
    server.registerTool(
      tool.name,
      { title: tool.title, description: tool.description, inputSchema: tool.inputSchema, annotations: { readOnlyHint: tool.readOnly } },
      async (args) => {
        try {
          const result = await tool.run(args as never)
          return result instanceof ToolContent ? { content: result.content } : text(result)
        } catch (err) {
          if (err instanceof ToolError) return text(err.message, true)
          console.error(`MCP tool ${tool.name} failed`, err)
          return text('Something went wrong on the Gazette desk. Try again.', true)
        }
      },
    )
  }
  return server
}
