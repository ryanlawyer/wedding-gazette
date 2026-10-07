import type { Tool } from './define'
import { getContentTool } from './getContent'
import { getPaperTool } from './getPaper'
import { listPapersTool } from './listPapers'

/** Every tool Claude can call. Add a tool = write a `defineTool(...)` and list it here. */
export const TOOLS: Tool[] = [listPapersTool, getPaperTool, getContentTool]
