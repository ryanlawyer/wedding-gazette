import { z } from 'zod'
import { createPrintToken } from '@/auth/session'
import { env } from '@/config/env'
import { listContent } from '@/data/contentRepo'
import { resolveRef, type ContentMap } from '@/domain/content'
import type { Block, Page, PublicationDoc } from '@/domain/types'
import { renderPageImage } from '@/export/pdf'
import { applyPolish } from '@/layout/vision/apply'
import { getVisionProvider } from '@/layout/vision/resolve'
import { critiqueResult, type PageContext } from '@/layout/vision/schemas'
import { describeFix, FONT_KEY, validateIssues, type PolishIssue } from '@/layout/vision/validate'
import { defineTool, ToolError } from './define'
import { editPaper, pageAt, pageIndexArg, paperIdArg, requirePaper } from './paperOps'
import { guardProvider } from './providers'

/** A few words that say what a block holds, so the model can tell blocks of one kind apart. */
function blockLabel(block: Block, content: ContentMap): string | undefined {
  if (block.content.type === 'text') return block.content.text.slice(0, 80)
  const item = resolveRef(content, block)
  if (!item) return undefined
  const text = 'headline' in item ? item.headline : 'caption' in item ? item.caption : ''
  return text ? text.slice(0, 80) : undefined
}

function pageContext(doc: PublicationDoc, page: Page, content: ContentMap): PageContext {
  return {
    pageWidthIn: doc.pageWidthIn, pageHeightIn: doc.pageHeightIn, safeIn: doc.safeIn,
    blocks: page.blocks.map((b) => {
      const fontKey = FONT_KEY[b.kind]
      return {
        id: b.id, kind: b.kind, xIn: b.xIn, yIn: b.yIn, wIn: b.wIn, hIn: b.hIn, label: blockLabel(b, content),
        fontPt: fontKey && b.style[fontKey] !== undefined ? Number(b.style[fontKey]) : undefined,
      }
    }),
  }
}

const findingView = (i: PolishIssue) => ({ blockId: i.blockId, problem: i.problem, fix: i.fix, summary: describeFix(i.fix) })

export const polishPageTool = defineTool({
  name: 'polish_page',
  title: 'Look over a page for layout problems (in-app AI)',
  description: 'Have the Gazette\'s vision assistant look at a picture of one page and list layout problems with a proposed fix for each (move, resize, headline size, swap two boxes, shorten a story). It only REPORTS: nothing changes until you pass the findings you want to apply_polish. Takes up to a minute.',
  inputSchema: { paperId: paperIdArg, pageIndex: pageIndexArg },
  readOnly: true,
  async run({ paperId, pageIndex }) {
    const doc = await requirePaper(paperId)
    const page = pageAt(doc, pageIndex)
    if (page.blocks.length === 0) throw new ToolError('Put something on the page first.')
    const content = await listContent(paperId)
    const raw = await guardProvider('polish_page', async () => {
      const vision = await getVisionProvider()
      if (!vision) throw new ToolError('Page polish is not set up. The operator can add a vision connection on the Gazette desk Settings page.')
      const image = await renderPageImage(paperId, pageIndex + 1, await createPrintToken(env().SESSION_SECRET))
      return vision.critiquePage(image, pageContext(doc, page, content))
    })
    const { issues, dropped } = validateIssues(doc, page, raw.issues)
    return { pageIndex, findings: issues.map(findingView), droppedAsUnsafe: dropped }
  },
})

const issueSchema = critiqueResult.shape.issues.element

export const applyPolishTool = defineTool({
  name: 'apply_polish',
  title: 'Apply chosen polish fixes',
  description: 'Apply the findings you chose from polish_page (pass them back exactly as given: blockId, problem and fix). They are checked again against the page as it is now, and any that no longer fit are skipped. "Shorten a story" fixes are not applied here; use update_article for those. Returns what was applied.',
  inputSchema: { paperId: paperIdArg, pageIndex: pageIndexArg, findings: z.array(issueSchema).min(1).max(30) },
  readOnly: false,
  run: ({ paperId, pageIndex, findings }) => editPaper(paperId, async (doc) => {
    const page = pageAt(doc, pageIndex)
    const { issues } = validateIssues(doc, page, findings)
    const layout = issues.filter((i) => i.fix.kind !== 'trim')
    const trims = issues.filter((i) => i.fix.kind === 'trim')
    return {
      doc: applyPolish(doc, page.id, layout),
      result: {
        applied: layout.map(findingView),
        notApplied: trims.map(findingView),
        skipped: findings.length - issues.length,
      },
    }
  }),
})
