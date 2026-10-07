import type { z } from 'zod'

/** A problem the caller can act on (unknown paper, bad id). Its message is shown to Claude as is. */
export class ToolError extends Error {}

/** MCP content blocks (text, images) a tool returns as they are, instead of one JSON text block. */
export type ContentBlock = { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string }

export class ToolContent {
  constructor(readonly content: ContentBlock[]) {}
}

export interface ToolDef<S extends z.ZodRawShape> {
  name: string
  title: string
  description: string
  /** Zod shape of the arguments; validated by the MCP server before `run`. */
  inputSchema: S
  /** True for tools that never change a paper. */
  readOnly: boolean
  run: (args: z.infer<z.ZodObject<S>>) => Promise<unknown>
}

/** A registry entry with its argument type erased; the MCP server has already validated the arguments against `inputSchema`. */
export interface Tool {
  name: string
  title: string
  description: string
  inputSchema: z.ZodRawShape
  readOnly: boolean
  run: (args: never) => Promise<unknown>
}

export const defineTool = <S extends z.ZodRawShape>(def: ToolDef<S>): Tool => def as unknown as Tool
