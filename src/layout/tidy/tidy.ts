import type { Block, Page, PublicationDoc } from '@/domain/types'
import { MIN_BLOCK_IN } from '@/domain/units'
import { alignColumns } from './align'
import { EPS, grid, inside, overlaps, safeArea, toBox, type Area, type Box } from './geometry'
import { below, buildStack, criticalChain, fillStacks, placeTops, slackOf, spansColumns, type StackGraph } from './stack'

/**
 * The smallest height, in inches on the 1/8 grid, that shows all of a story's text at this width and column
 * count, or null when the block cannot be measured (not a story, no text, not on screen).
 */
export type MeasureStory = (block: Block, wIn: number, columns: number) => number | null

export interface TidyResult {
  /** The page's blocks after Tidy; only position, size and story columns differ from the input. */
  blocks: Block[]
  /** The boxes Tidy could not fit on the page (cut to fit; a story shows cut-off text). */
  problems: string[]
  /** True when the result would break a rule (overlap or outside the safe area), so it must not be applied. */
  blocked: boolean
}

const MAX_COLUMNS = 4
const columnsOf = (b: Block): number => (typeof b.style.columns === 'number' ? b.style.columns : 2)

/** Each story's fitted height at its aligned width; other boxes keep theirs. */
function startHeights(page: Page, boxes: Box[], measure: MeasureStory, columns: Map<string, number>): Map<string, number> {
  return new Map(boxes.filter((b) => !b.fixed).map((b) => {
    const block = page.blocks.find((x) => x.id === b.id)!
    const fit = block.kind === 'story' ? measure(block, b.wIn, columns.get(b.id)!) : null
    return [b.id, Math.max(MIN_BLOCK_IN, grid(fit ?? b.hIn))]
  }))
}

/**
 * For each story Tidy had to cut, try one more or one fewer column and keep a count that makes it shorter.
 * A story that fits keeps the columns the editor gave it. Returns the new column counts, or null when none helps.
 */
function retryColumns(page: Page, cut: string[], start: Map<string, number>, measure: MeasureStory, columns: Map<string, number>, widths: Map<string, number>): Map<string, number> | null {
  const next = new Map(columns)
  let changed = false
  for (const sid of cut) {
    const block = page.blocks.find((b) => b.id === sid)!
    if (block.kind !== 'story') continue
    const cur = columns.get(sid)!
    const tries = [cur + 1, cur - 1].filter((c) => c >= 1 && c <= MAX_COLUMNS)
      .map((c) => ({ c, h: measure(block, widths.get(sid)!, c) }))
      .filter((t): t is { c: number; h: number } => t.h !== null && t.h < start.get(sid)! - EPS)
      .sort((x, y) => x.h - y.h)
    if (tries[0]) { next.set(sid, tries[0].c); changed = true }
  }
  return changed ? next : null
}

/**
 * Cut boxes that still run past their floor, deepest first, so a cut higher up is not undone below. The
 * height comes from the boxes that set the overflowing box's place, nearest first. A box that spans several
 * columns is their floor: it gives height only after the column above it has nothing left to give.
 */
function cutToFit(g: StackGraph, start: Map<string, number>, area: Area): { heights: Map<string, number>; cut: string[] } {
  let heights = start
  const cut = new Set<string>()
  for (let i = 0; i < 50; i += 1) {
    const tops = placeTops(g, heights, area)
    const slack = slackOf(g, heights, tops)
    const over = [...slack].filter(([, s]) => s < -EPS).map(([id]) => id)
    const deepest = over.find((id) => ![...below(g, id)].some((b) => over.includes(b)))
    if (!deepest) return { heights, cut: [...cut] }
    let need = -slack.get(deepest)!
    const next = new Map(heights)
    const [self, ...upper] = criticalChain(g, heights, tops, deepest)
    const chain = spansColumns(g, self) ? [...upper, self] : [self, ...upper]
    for (const id of chain) {
      if (need <= EPS) break
      const take = Math.min(need, next.get(id)! - MIN_BLOCK_IN)
      if (take <= EPS) continue
      next.set(id, grid(next.get(id)! - take))
      need -= take
      cut.add(id)
    }
    if (need > EPS) return { heights: next, cut: [...cut] }
    heights = next
  }
  return { heights, cut: [...cut] }
}

/** Fill, then cut what still does not fit, then fill again so columns end at the boxes under them. */
function fitAll(g: StackGraph, start: Map<string, number>, area: Area) {
  const fitted = cutToFit(g, fillStacks(g, start, area).heights, area)
  return { ...fillStacks(g, fitted.heights, area), cut: fitted.cut }
}

/**
 * Tidy one page without touching content: align edges to shared column lines with 0.25 in gutters, fit each
 * story's height to its text, stack boxes down each column, and give leftover height to photos and ads (or
 * take it from them) so each column ends at the bottom margin or at the box under it. Locked and rotated
 * boxes stay where they are.
 */
export function tidyPage(doc: PublicationDoc, page: Page, measure: MeasureStory): TidyResult {
  const area: Area = safeArea(doc)
  const aligned = alignColumns(page.blocks.map(toBox), area)
  const widths = new Map(aligned.map((b) => [b.id, b.wIn]))
  let columns = new Map(page.blocks.filter((b) => b.kind === 'story').map((b) => [b.id, columnsOf(b)]))
  const g = buildStack(aligned, area)

  const start = startHeights(page, aligned, measure, columns)
  let { heights, tops, cut } = fitAll(g, start, area)
  // Only a story that had to be cut tries another column count.
  const retried = retryColumns(page, cut, start, measure, columns, widths)
  if (retried) {
    columns = retried
    ;({ heights, tops, cut } = fitAll(g, startHeights(page, aligned, measure, columns), area))
  }

  const byId = new Map(aligned.map((b) => [b.id, b]))
  const blocks = page.blocks.map((b): Block => {
    const box = byId.get(b.id)!
    if (box.fixed) return b
    const next = { ...b, xIn: box.xIn, yIn: tops.get(b.id)!, wIn: box.wIn, hIn: heights.get(b.id)! }
    const cols = columns.get(b.id)
    return cols !== undefined && cols !== columnsOf(b) ? { ...next, style: { ...b.style, columns: cols } } : next
  })
  return { blocks, problems: cut, blocked: !followsRules(blocks, area) }
}

const onGrid = (v: number): boolean => Math.abs(grid(v) - v) < EPS

/**
 * Every movable box is on the 1/8 in grid and inside the safe area, and no box Tidy moves overlaps another.
 * Two fixed boxes are left as the editor placed them.
 */
export function followsRules(blocks: Block[], area: Area): boolean {
  const boxes = blocks.map(toBox)
  if (boxes.some((b) => !b.fixed && (!inside(b, area) || ![b.xIn, b.yIn, b.wIn, b.hIn].every(onGrid)))) return false
  return boxes.every((a, i) => boxes.every((b, j) => j <= i || (a.fixed && b.fixed) || !overlaps(a, b)))
}
