import { z } from 'zod'
import { getContentItem } from '@/data/contentRepo'
import { addBlock, findBlock, newBlock, removeBlock, updateBlock } from '@/domain/doc'
import { blockSchema } from '@/domain/schema'
import { BLOCK_KINDS, CONTENT_TYPES, type Block, type PublicationDoc } from '@/domain/types'
import { MIN_BLOCK_IN } from '@/domain/units'
import { keepReachable } from '@/editor/geometry'
import { fillsType } from '@/layout/kinds'
import { storyStyleView } from '../projection'
import { defineTool, ToolError } from './define'
import { editPaper, pageAt, pageIndexArg, paperIdArg } from './paperOps'

const TEXT_KINDS: readonly string[] = ['headline', 'pullquote']
const MAX_IN = 60

const xIn = blockSchema.shape.xIn.min(-MAX_IN).max(MAX_IN).describe('Left edge in inches from the page\'s left trim')
const yIn = blockSchema.shape.yIn.min(-MAX_IN).max(MAX_IN).describe('Top edge in inches from the page\'s top trim')
const wIn = blockSchema.shape.wIn.max(MAX_IN).describe(`Width in inches (at least ${MIN_BLOCK_IN})`)
const hIn = blockSchema.shape.hIn.max(MAX_IN).describe(`Height in inches (at least ${MIN_BLOCK_IN})`)
const rotationDeg = z.number().min(-360).max(360).describe('Rotation in degrees')
const text = z.string().max(2_000).describe('The words in a headline or pull-quote box')
const boxIdArg = z.string().min(1).max(100).describe('A box id from get_paper')

const columns = z.number().int().min(1).max(6).describe('Number of text columns in a story box (1 to 6)')
const dropCap = z.boolean().describe('Whether a story box starts with a drop cap (default true)')
const headlineSizePt = z.number().min(12).max(96).describe('Headline size in points for a story box (12 to 96)')

const boxSummary = (b: Block, pageIndex: number) => ({
  id: b.id, pageIndex, kind: b.kind, xIn: b.xIn, yIn: b.yIn, wIn: b.wIn, hIn: b.hIn, rotationDeg: b.rotationDeg, locked: b.locked,
  ...storyStyleView(b),
})

function requireBox(doc: PublicationDoc, boxId: string) {
  const found = findBlock(doc, boxId)
  if (!found) throw new ToolError('No box with that id on this paper. Call get_paper to see the box ids.')
  return found
}

function requireTextKind(kind: string) {
  if (!TEXT_KINDS.includes(kind)) throw new ToolError(`Only headline and pullquote boxes hold typed text; a ${kind} box takes content from place_content.`)
}

export const addBoxTool = defineTool({
  name: 'add_box',
  title: 'Add a box',
  description: 'Add an empty box of a kind (masthead, headline, story, photo, ad, pullquote, rule, crossword, extra) to a page, in inches. A box is kept partly on the sheet. Headline and pullquote boxes can take `text` right away; other boxes are filled with place_content. Returns the box id and the new revision.',
  inputSchema: {
    paperId: paperIdArg, pageIndex: pageIndexArg, kind: z.enum(BLOCK_KINDS), xIn, yIn, wIn, hIn,
    rotationDeg: rotationDeg.optional(), text: text.optional(),
  },
  readOnly: false,
  run: ({ paperId, pageIndex, kind, xIn: x, yIn: y, wIn: w, hIn: h, rotationDeg: rot, text: words }) => editPaper(paperId, async (doc) => {
    const page = pageAt(doc, pageIndex)
    if (words !== undefined) requireTextKind(kind)
    const pos = keepReachable({ xIn: x, yIn: y }, { wIn: w, hIn: h }, doc)
    const block = newBlock(kind, { ...pos, wIn: w, hIn: h, rotationDeg: rot ?? 0, ...(words !== undefined && { content: { type: 'text' as const, text: words } }) })
    const next = addBlock(doc, page.id, block)
    const saved = findBlock(next, block.id)!.block
    return { doc: next, result: { box: boxSummary(saved, pageIndex) } }
  }),
})

export const updateBoxTool = defineTool({
  name: 'update_box',
  title: 'Change a box',
  description: 'Move, resize, rotate, lock or unlock a box, or change the text of a headline or pullquote box. For a story box you can also set `columns` (1 to 6), `headlineSizePt` (12 to 96) and `dropCap` (false turns the drop cap off); these are refused on other boxes. Only the fields you give change. A locked box cannot move, resize or change until you unlock it (locked: false) in the same call. Returns the box and the new revision.',
  inputSchema: {
    paperId: paperIdArg, boxId: boxIdArg, xIn: xIn.optional(), yIn: yIn.optional(), wIn: wIn.optional(), hIn: hIn.optional(),
    rotationDeg: rotationDeg.optional(), locked: z.boolean().optional(), text: text.optional(),
    columns: columns.optional(), headlineSizePt: headlineSizePt.optional(), dropCap: dropCap.optional(),
  },
  readOnly: false,
  run: ({ paperId, boxId, text: words, columns: cols, headlineSizePt: headPt, dropCap: drop, ...change }) => editPaper(paperId, async (doc) => {
    const { page, block } = requireBox(doc, boxId)
    const patch = Object.fromEntries(Object.entries(change).filter(([, v]) => v !== undefined)) as Partial<Block>
    const styleChange = cols !== undefined || headPt !== undefined || drop !== undefined
    if (Object.keys(patch).length === 0 && words === undefined && !styleChange) throw new ToolError('Nothing to change: give a position, size, rotation, locked, text, columns, headlineSizePt or dropCap.')
    const geometry = ['xIn', 'yIn', 'wIn', 'hIn', 'rotationDeg'].some((k) => k in patch)
    if (block.locked && patch.locked !== false && (geometry || words !== undefined || styleChange)) throw new ToolError('That box is locked. Set locked: false in the same call to change it.')
    if (words !== undefined) requireTextKind(block.kind)
    if (styleChange && block.kind !== 'story') throw new ToolError(`Columns, headline size and drop cap only apply to story boxes; this is a ${block.kind} box.`)
    if (styleChange) patch.style = { ...block.style, ...(cols !== undefined && { columns: cols }), ...(headPt !== undefined && { headSizePt: headPt }), ...(drop !== undefined && { dropCap: drop }) }
    const size = { wIn: patch.wIn ?? block.wIn, hIn: patch.hIn ?? block.hIn }
    const pos = geometry ? keepReachable({ xIn: patch.xIn ?? block.xIn, yIn: patch.yIn ?? block.yIn }, size, doc) : {}
    const next = updateBlock(doc, boxId, { ...patch, ...pos, ...(words !== undefined && { content: { type: 'text' as const, text: words } }) })
    return { doc: next, result: { box: boxSummary(findBlock(next, boxId)!.block, page.index) } }
  }),
})

export const removeBoxTool = defineTool({
  name: 'remove_box',
  title: 'Remove a box',
  description: 'Remove a box from its page. The story, ad, photo or other content it held stays in the paper\'s content. A locked box must be unlocked first. Returns the new revision.',
  inputSchema: { paperId: paperIdArg, boxId: boxIdArg },
  readOnly: false,
  run: ({ paperId, boxId }) => editPaper(paperId, async (doc) => {
    const { block } = requireBox(doc, boxId)
    if (block.locked) throw new ToolError('That box is locked. Unlock it with update_box (locked: false) first.')
    return { doc: removeBlock(doc, boxId), result: { removed: boxId } }
  }),
})

export const placeContentTool = defineTool({
  name: 'place_content',
  title: 'Put content in a box',
  description: 'Fill a box with an article, ad, photo, extra or crossword from this paper\'s content (see get_content for the ids). The box must be the matching kind: story for an article, photo for a photo, ad, extra, crossword. It replaces whatever the box held. Content from another paper is refused.',
  inputSchema: {
    paperId: paperIdArg, boxId: boxIdArg, contentType: z.enum(CONTENT_TYPES), contentId: z.string().min(1).max(100).describe('The id of the article, ad, photo, extra or crossword'),
  },
  readOnly: false,
  run: ({ paperId, boxId, contentType, contentId }) => editPaper(paperId, async (doc) => {
    const { page, block } = requireBox(doc, boxId)
    if (!fillsType(block.kind, contentType)) throw new ToolError(`A ${block.kind} box cannot hold ${contentType === 'ad' ? 'an' : 'a'} ${contentType}. Use a matching box, or add one with add_box.`)
    if (!(await getContentItem(paperId, contentType, contentId))) throw new ToolError(`This paper has no ${contentType} with that id. Call get_content to see its content.`)
    const next = updateBlock(doc, boxId, { content: { type: 'ref', contentType, contentId } })
    return { doc: next, result: { box: boxSummary(findBlock(next, boxId)!.block, page.index), placed: { contentType, contentId } } }
  }),
})
