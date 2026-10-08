import { z } from 'zod'
import { addPage, movePage, removePage, renamePage } from '@/domain/doc'
import { PAGE_NAME_MAX } from '@/domain/types'
import { defineTool, ToolError } from './define'
import { editPaper, pageAt, pageIndexArg, pageList, paperIdArg } from './paperOps'

export const addPageTool = defineTool({
  name: 'add_page',
  title: 'Add a page',
  description: 'Add a blank page at the end of the paper. Returns the new revision and the page list.',
  inputSchema: { paperId: paperIdArg },
  readOnly: false,
  run: ({ paperId }) => editPaper(paperId, async (doc) => {
    const next = addPage(doc)
    return { doc: next, result: { pageIndex: next.pages.length - 1, pages: pageList(next) } }
  }),
})

export const deletePageTool = defineTool({
  name: 'delete_page',
  title: 'Delete a page',
  description: 'Delete a page and everything laid out on it (the stories, ads and photos themselves stay in the paper\'s content). The paper keeps at least one page. Pages after it move up by one, so the indexes change. Returns the new revision and the page list.',
  inputSchema: { paperId: paperIdArg, pageIndex: pageIndexArg },
  readOnly: false,
  run: ({ paperId, pageIndex }) => editPaper(paperId, async (doc) => {
    const page = pageAt(doc, pageIndex)
    if (doc.pages.length <= 1) throw new ToolError('A paper needs at least one page.')
    const next = removePage(doc, page.id)
    return { doc: next, result: { pages: pageList(next) } }
  }),
})

export const movePageTool = defineTool({
  name: 'move_page',
  title: 'Move a page',
  description: 'Move a page to a new position (0 is first). The other pages shift to make room. Returns the new revision and the page list.',
  inputSchema: { paperId: paperIdArg, pageIndex: pageIndexArg, toIndex: z.number().int().min(0).max(999).describe('The index the page should end up at') },
  readOnly: false,
  run: ({ paperId, pageIndex, toIndex }) => editPaper(paperId, async (doc) => {
    const page = pageAt(doc, pageIndex)
    pageAt(doc, toIndex)
    const next = movePage(doc, page.id, toIndex)
    return { doc: next, result: { pages: pageList(next) } }
  }),
})

export const renamePageTool = defineTool({
  name: 'rename_page',
  title: 'Name a page',
  description: `Give a page a short label for the desk's page rail, such as "Our story". It is never printed or shown on the web edition. An empty name clears it (at most ${PAGE_NAME_MAX} characters).`,
  inputSchema: { paperId: paperIdArg, pageIndex: pageIndexArg, name: z.string().max(PAGE_NAME_MAX) },
  readOnly: false,
  run: ({ paperId, pageIndex, name }) => editPaper(paperId, async (doc) => {
    const next = renamePage(doc, pageAt(doc, pageIndex).id, name)
    return { doc: next, result: { pages: pageList(next) } }
  }),
})
