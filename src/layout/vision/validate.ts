import type { Block, Page, PublicationDoc } from '@/domain/types'
import { MIN_BLOCK_IN, snapIn } from '@/domain/units'
import type { RawIssue } from './schemas'

/** A fix that passed the validator. Geometry is on the 1/8 in grid and inside the safe area. */
export type Fix =
  | { kind: 'resize'; wIn: number; hIn: number }
  | { kind: 'move'; xIn: number; yIn: number }
  | { kind: 'fontSize'; sizePt: number }
  | { kind: 'trim' }
  | { kind: 'swap'; targetBlockId: string }

export interface PolishIssue {
  blockId: string
  problem: string
  fix: Fix
}

export const FONT_MIN_PT = 10
export const FONT_MAX_PT = 200

/** The style key that holds each kind's headline size. Other kinds have no size to change. */
export const FONT_KEY: Partial<Record<Block['kind'], 'sizePt' | 'headSizePt'>> = { headline: 'sizePt', story: 'headSizePt' }

const EPS = 1e-6

interface Rect { xIn: number; yIn: number; wIn: number; hIn: number }

const overlaps = (a: Rect, b: Rect): boolean =>
  a.xIn < b.xIn + b.wIn - EPS && b.xIn < a.xIn + a.wIn - EPS && a.yIn < b.yIn + b.hIn - EPS && b.yIn < a.yIn + a.hIn - EPS

const insideSafe = (r: Rect, doc: PublicationDoc): boolean =>
  r.xIn >= doc.safeIn - EPS && r.yIn >= doc.safeIn - EPS &&
  r.xIn + r.wIn <= doc.pageWidthIn - doc.safeIn + EPS && r.yIn + r.hIn <= doc.pageHeightIn - doc.safeIn + EPS

/** The block's box as drawn: a rotated block turns about its centre, so its bounds are the turned box's. */
function boundsOf(b: Block): Rect {
  const rad = (b.rotationDeg * Math.PI) / 180
  const w = Math.abs(b.wIn * Math.cos(rad)) + Math.abs(b.hIn * Math.sin(rad))
  const h = Math.abs(b.wIn * Math.sin(rad)) + Math.abs(b.hIn * Math.cos(rad))
  return { xIn: b.xIn + b.wIn / 2 - w / 2, yIn: b.yIn + b.hIn / 2 - h / 2, wIn: w, hIn: h }
}

const num = (v: number | null | undefined): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

/**
 * Keep only the model's issues that are safe to offer. An issue is kept when its block (and a swap's second
 * block) is on this page and unlocked, and its fix is sane: a move or resize of an unrotated block, snapped to the 1/8 in grid that
 * stays inside the safe area and overlaps no other block (a rotated neighbour counts as the box it draws), a headline or story font size in range, a trim of a
 * story that holds an article, or a swap of two blocks of the same kind. Geometry is checked against the page
 * as earlier kept issues would leave it, so applying them together can't collide. Returns the kept issues
 * and how many were dropped.
 */
export function validateIssues(doc: PublicationDoc, page: Page, proposal: RawIssue[]): { issues: PolishIssue[]; dropped: number } {
  const rects = new Map<string, Rect>(page.blocks.map((b) => [b.id, boundsOf(b)]))
  const byId = new Map(page.blocks.map((b) => [b.id, b]))
  const issues: PolishIssue[] = []

  const fits = (id: string, next: Rect): boolean =>
    next.wIn >= MIN_BLOCK_IN - EPS && next.hIn >= MIN_BLOCK_IN - EPS && insideSafe(next, doc) &&
    [...rects].every(([otherId, r]) => otherId === id || !overlaps(next, r))

  for (const raw of proposal) {
    const block = raw.blockId ? byId.get(raw.blockId) : undefined
    if (!block || block.locked || !raw.problem.trim()) continue
    const turned = block.rotationDeg % 360 !== 0
    const problem = raw.problem.trim()
    const f = raw.fix
    const cur = rects.get(block.id)!

    if (f.kind === 'move') {
      if (turned) continue // a rotated block's drawn bounds are not its box; leave its position to the editor
      const x = num(f.xIn), y = num(f.yIn)
      if (x === null || y === null) continue
      const next = { ...cur, xIn: snapIn(x), yIn: snapIn(y) }
      if ((next.xIn === cur.xIn && next.yIn === cur.yIn) || !fits(block.id, next)) continue
      rects.set(block.id, next)
      issues.push({ blockId: block.id, problem, fix: { kind: 'move', xIn: next.xIn, yIn: next.yIn } })
    } else if (f.kind === 'resize') {
      if (turned) continue
      const w = num(f.wIn), h = num(f.hIn)
      if (w === null || h === null) continue
      const next = { ...cur, wIn: snapIn(w), hIn: snapIn(h) }
      if ((next.wIn === cur.wIn && next.hIn === cur.hIn) || !fits(block.id, next)) continue
      rects.set(block.id, next)
      issues.push({ blockId: block.id, problem, fix: { kind: 'resize', wIn: next.wIn, hIn: next.hIn } })
    } else if (f.kind === 'fontSize') {
      const pt = num(f.sizePt)
      if (pt === null || !FONT_KEY[block.kind] || pt < FONT_MIN_PT || pt > FONT_MAX_PT) continue
      issues.push({ blockId: block.id, problem, fix: { kind: 'fontSize', sizePt: Math.round(pt) } })
    } else if (f.kind === 'trim') {
      if (block.kind !== 'story' || block.content.type !== 'ref' || block.content.contentType !== 'article') continue
      issues.push({ blockId: block.id, problem, fix: { kind: 'trim' } })
    } else if (f.kind === 'swap') {
      const other = f.targetBlockId ? byId.get(f.targetBlockId) : undefined
      if (!other || other.id === block.id || other.locked || other.kind !== block.kind) continue
      issues.push({ blockId: block.id, problem, fix: { kind: 'swap', targetBlockId: other.id } })
    }
  }
  return { issues, dropped: proposal.length - issues.length }
}

/** A plain description of a fix, for the checklist. */
export function describeFix(fix: Fix): string {
  switch (fix.kind) {
    case 'resize': return `Resize to ${fix.wIn} × ${fix.hIn} in`
    case 'move': return `Move to ${fix.xIn} in across, ${fix.yIn} in down`
    case 'fontSize': return `Set the headline size to ${fix.sizePt} pt`
    case 'trim': return 'Shorten the story to fit its box'
    case 'swap': return 'Swap the contents of these two boxes'
  }
}
