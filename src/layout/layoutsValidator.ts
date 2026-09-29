import { BLOCK_KINDS, type BlockKind, type Page, type PublicationDoc } from '@/domain/types'
import type { TemplateBlock } from '@/domain/templates'
import { MIN_BLOCK_IN, snapIn } from '@/domain/units'
import type { GenerateResult } from './schemas'

const EPS = 1e-6
export const MAX_LAYOUTS = 3

const isKind = (k: string): k is BlockKind => (BLOCK_KINDS as readonly string[]).includes(k)

const overlaps = (a: TemplateBlock, b: TemplateBlock): boolean =>
  a.xIn < b.xIn + b.wIn - EPS && b.xIn < a.xIn + a.wIn - EPS && a.yIn < b.yIn + b.hIn - EPS && b.yIn < a.yIn + a.hIn - EPS

/** The block kinds on a page, counted. */
export function kindCounts(blocks: { kind: BlockKind }[]): Map<BlockKind, number> {
  const counts = new Map<BlockKind, number>()
  for (const b of blocks) counts.set(b.kind, (counts.get(b.kind) ?? 0) + 1)
  return counts
}

/** Snap one proposed block to the 1/8 in grid, or null when it is not a usable block. */
function snapBlock(raw: GenerateResult['layouts'][number]['blocks'][number]): TemplateBlock | null {
  if (!isKind(raw.kind)) return null
  const nums = [raw.xIn, raw.yIn, raw.wIn, raw.hIn]
  if (!nums.every(Number.isFinite)) return null
  return { kind: raw.kind, xIn: snapIn(raw.xIn), yIn: snapIn(raw.yIn), wIn: snapIn(raw.wIn), hIn: snapIn(raw.hIn) }
}

/**
 * Keep only the arrangements that are safe to apply to `page`. Each block is snapped to the 1/8 in grid, then
 * an arrangement survives only when every block is a known kind, inside the safe area, at least the minimum
 * size, overlaps no other block, and the arrangement has at least as many blocks of each kind as the page has
 * now (so every placed item keeps a home). At most three survive. `dropped` counts the rejected ones.
 */
export function validateArrangements(doc: PublicationDoc, page: Page, proposal: GenerateResult): { layouts: TemplateBlock[][]; dropped: number } {
  const need = kindCounts(page.blocks)
  const layouts: TemplateBlock[][] = []
  for (const { blocks: raw } of proposal.layouts) {
    const blocks = raw.map(snapBlock)
    if (blocks.length === 0 || blocks.some((b) => b === null)) continue
    const snapped = blocks as TemplateBlock[]
    const inside = snapped.every((b) =>
      b.wIn >= MIN_BLOCK_IN - EPS && b.hIn >= MIN_BLOCK_IN - EPS &&
      b.xIn >= doc.safeIn - EPS && b.yIn >= doc.safeIn - EPS &&
      b.xIn + b.wIn <= doc.pageWidthIn - doc.safeIn + EPS && b.yIn + b.hIn <= doc.pageHeightIn - doc.safeIn + EPS)
    if (!inside) continue
    if (snapped.some((a, i) => snapped.slice(i + 1).some((b) => overlaps(a, b)))) continue
    const have = kindCounts(snapped)
    if ([...need].some(([kind, n]) => (have.get(kind) ?? 0) < n)) continue
    if (layouts.length < MAX_LAYOUTS) layouts.push(snapped)
  }
  return { layouts, dropped: proposal.layouts.length - layouts.length }
}
