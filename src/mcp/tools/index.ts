import { applyLayoutTool } from './applyLayout'
import { autoFillPageTool, planPaperTool } from './aiLayout'
import { addBoxTool, placeContentTool, removeBoxTool, updateBoxTool } from './boxes'
import {
  setCrosswordCluesTool, updateArticleTool, updatePhotoCaptionTool, writeAdTool, writeArticleTool, writeExtraTool,
} from './content'
import type { Tool } from './define'
import { getContentTool } from './getContent'
import { getPaperTool } from './getPaper'
import { listPapersTool } from './listPapers'
import { exportPdfTool, generateImageTool, viewPhotoTool } from './media'
import { createPhotoUploadTool } from './photoUpload'
import { addPageTool, deletePageTool, movePageTool, renamePageTool } from './pages'
import { applyPolishTool, polishPageTool } from './polish'

/** Every tool Claude can call. Add a tool = write a `defineTool(...)` and list it here. */
export const TOOLS: Tool[] = [
  // read
  listPapersTool, getPaperTool, getContentTool, viewPhotoTool,
  // pages and boxes
  addPageTool, deletePageTool, movePageTool, renamePageTool, applyLayoutTool,
  addBoxTool, updateBoxTool, removeBoxTool, placeContentTool,
  // content
  writeArticleTool, updateArticleTool, writeAdTool, writeExtraTool, setCrosswordCluesTool, updatePhotoCaptionTool,
  createPhotoUploadTool,
  // in-app AI and render
  planPaperTool, autoFillPageTool, generateImageTool, polishPageTool, applyPolishTool, exportPdfTool,
]
