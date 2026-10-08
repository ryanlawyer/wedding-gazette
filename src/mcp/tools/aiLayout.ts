import { z } from 'zod'
import { createContent, listContent } from '@/data/contentRepo'
import { applyAssignments } from '@/layout/applyAssignments'
import { validateFill } from '@/layout/fillValidator'
import { BLOCK_CONTENT_TYPE } from '@/layout/kinds'
import { articlesToCreate, buildPlanDoc } from '@/layout/planBuild'
import { validatePlan } from '@/layout/planValidator'
import { fillRequest, planRequest } from '@/layout/schemas'
import { defineTool, ToolError } from './define'
import { editPaper, pageAt, pageIndexArg, pageList, paperIdArg, type Created } from './paperOps'
import { contentItems, guardProvider, placedIds, writingProvider } from './providers'

const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many)

export const planPaperTool = defineTool({
  name: 'plan_paper',
  title: 'Plan the whole paper (in-app AI)',
  description: 'Ask the Gazette\'s own writing assistant to plan the paper from its brief and lay it out: it picks 4 to 24 pages (a multiple of 4), creates any missing empty stories, and fills the boxes with the paper\'s existing content. This REPLACES ALL PAGES of the paper (the content items stay), so pass replaceAllPages: true to confirm. Story text is not auto-fitted to its boxes. Returns the new page list and revision.',
  inputSchema: { paperId: paperIdArg, replaceAllPages: z.literal(true).describe('Must be true: the current pages are replaced') },
  readOnly: false,
  run: ({ paperId }) => editPaper(paperId, async (doc) => {
    const provider = await writingProvider()
    const content = await listContent(paperId)
    const request = planRequest.parse({ brief: doc.brief, content: contentItems(content) })
    const raw = await guardProvider('plan_paper', () => provider.planPaper(request))
    const checked = validatePlan(raw)
    if (!checked.ok) throw new ToolError(checked.error)
    const made: string[] = []
    const created: Created[] = []
    for (const sectionKind of articlesToCreate(checked.pages, content)) {
      const id = (await createContent(paperId, 'article', { sectionKind })).id
      made.push(id)
      created.push({ type: 'article', id })
    }
    const next = buildPlanDoc(doc, checked.pages, await listContent(paperId))
    return { doc: next, result: { pages: pageList(next), createdArticleIds: made }, created }
  }),
})

export const autoFillPageTool = defineTool({
  name: 'auto_fill_page',
  title: 'Fill a page\'s empty boxes (in-app AI)',
  description: 'Ask the Gazette\'s own assistant to put existing content that is not yet placed (stories, photos, ads, extras, crosswords) into the empty boxes of one page. Only empty boxes change; suggestions that do not fit are skipped. Returns what was placed.',
  inputSchema: { paperId: paperIdArg, pageIndex: pageIndexArg },
  readOnly: false,
  run: ({ paperId, pageIndex }) => editPaper(paperId, async (doc) => {
    const page = pageAt(doc, pageIndex)
    const boxes = page.blocks.filter((b) => b.content.type === 'placeholder' && BLOCK_CONTENT_TYPE[b.kind]).map((b) => ({ blockId: b.id, kind: b.kind }))
    if (boxes.length === 0) throw new ToolError('No empty boxes on this page.')
    const placed = placedIds(doc)
    const content = await listContent(paperId)
    const items = contentItems(content, placed)
    if (items.length === 0) throw new ToolError('Nothing left to place. Write stories or ads, or add photos, first.')
    const provider = await writingProvider()
    const { assignments } = await guardProvider('auto_fill_page', () => provider.fillPage(fillRequest.parse({ brief: doc.brief, content: items, boxes })))
    const kept = validateFill(page, content, assignments, placed)
    const skipped = assignments.length - kept.length
    return {
      doc: applyAssignments(doc, page.id, kept),
      result: {
        placed: kept,
        note: `Placed ${kept.length} ${plural(kept.length, 'item', 'items')}.${skipped > 0 ? ` ${skipped} ${plural(skipped, "suggestion didn't fit and was skipped", "suggestions didn't fit and were skipped")}.` : ''}`,
      },
    }
  }),
})
