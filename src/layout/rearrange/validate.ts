import type { Block, Page, PublicationDoc } from '@/domain/types'
import { MIN_BLOCK_IN } from '@/domain/units'
import { FONT_MAX_PT, FONT_MIN_PT } from '@/layout/vision/validate'
import { EPS, grid, inside, isFixed, overlaps, safeArea, toBox } from '@/layout/tidy/geometry'
import type { RearrangeResult } from './schemas'

const MAX_COLUMNS = 4
const num = (v: number | null | undefined): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

type Entry = RearrangeResult['boxes'][number]

/** One reply entry applied to its block, keeping only the fields that pass the rules. Counts what it dropped. */
function applyEntry(block: Block, e: Entry, area: ReturnType<typeof safeArea>): { block: Block; dropped: number } {
  let next = block
  let dropped = 0
  const [x, y, w, h] = [num(e.xIn), num(e.yIn), num(e.wIn), num(e.hIn)]
  if ([e.xIn, e.yIn, e.wIn, e.hIn].some((v) => v !== null && v !== undefined)) {
    const geo = { xIn: grid(x ?? block.xIn), yIn: grid(y ?? block.yIn), wIn: grid(w ?? block.wIn), hIn: grid(h ?? block.hIn) }
    const ok = geo.wIn >= MIN_BLOCK_IN - EPS && geo.hIn >= MIN_BLOCK_IN - EPS && inside({ ...toBox(block), ...geo }, area)
    if (ok) next = { ...next, ...geo }
    else dropped += 1
  }
  const cols = num(e.columns)
  if (cols !== null) {
    if (block.kind === 'story' && Number.isInteger(cols) && cols >= 1 && cols <= MAX_COLUMNS) next = { ...next, style: { ...next.style, columns: cols } }
    else dropped += 1
  }
  const pt = num(e.headlinePt)
  const key = block.kind === 'story' ? 'headSizePt' : block.kind === 'headline' ? 'sizePt' : null
  if (pt !== null) {
    if (key && pt >= FONT_MIN_PT && pt <= FONT_MAX_PT) next = { ...next, style: { ...next.style, [key]: Math.round(pt) } }
    else dropped += 1
  }
  return { block: next, dropped }
}

/**
 * Apply the model's proposed arrangement to one page's blocks, keeping only what the hard rules allow: boxes
 * on this page that are not locked or rotated; position and size on the 1/8 grid inside the safe area; a
 * story's column count from 1 to 4; a story or headline size in range. Nothing else is read from the reply,
 * so content, crops and page never change and no box is added or removed. Where the new arrangement overlaps,
 * the later box goes back to where it was, until nothing overlaps. Returns the new blocks and the number of
 * entries or fields dropped.
 */
export function applyRearrange(doc: PublicationDoc, page: Page, reply: RearrangeResult): { blocks: Block[]; dropped: number } {
  const area = safeArea(doc)
  const byId = new Map(page.blocks.map((b) => [b.id, b]))
  const seen = new Set<string>()
  let dropped = 0
  let blocks = page.blocks
  for (const e of reply.boxes) {
    const block = byId.get(e.blockId)
    if (!block || isFixed(block) || seen.has(e.blockId)) { dropped += 1; continue }
    seen.add(e.blockId)
    const r = applyEntry(block, e, area)
    dropped += r.dropped
    blocks = blocks.map((b) => (b.id === block.id ? r.block : b))
  }
  return { blocks: undoOverlaps(page.blocks, blocks, [...seen]), dropped }
}

/** Put moved boxes back, last proposed first, until no two boxes overlap (or nothing moved is left). */
function undoOverlaps(original: Block[], proposed: Block[], order: string[]): Block[] {
  let blocks = proposed
  const pending = [...order]
  while (pending.length) {
    const boxes = blocks.map(toBox)
    const clash = pending.findLast((id) => {
      const me = boxes.find((b) => b.id === id)!
      return boxes.some((o) => o.id !== id && overlaps(me, o))
    })
    if (!clash) break
    pending.splice(pending.indexOf(clash), 1)
    const old = original.find((b) => b.id === clash)!
    blocks = blocks.map((b) => (b.id === clash ? { ...b, xIn: old.xIn, yIn: old.yIn, wIn: old.wIn, hIn: old.hIn } : b))
  }
  return blocks
}
