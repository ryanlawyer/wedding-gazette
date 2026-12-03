import { EPS, grid, gridDown, gridUp, GUTTER_IN, isFlexible, MIN_FLEX_H_IN, overlapsX, type Area, type Box } from './geometry'

/**
 * Who sits above whom. Boxes are taken top to bottom in their old order; a box's predecessors are the earlier
 * boxes it shares width with. Each movable box's floor is the safe-area bottom, or a gutter above the first
 * fixed box below it.
 */
export interface StackGraph {
  order: Box[]
  preds: Map<string, Box[]>
  succs: Map<string, string[]>
  floor: Map<string, number>
}

export function buildStack(boxes: Box[], area: Area): StackGraph {
  const order = [...boxes].sort((a, b) => a.yIn - b.yIn || a.xIn - b.xIn)
  const preds = new Map<string, Box[]>()
  const succs = new Map<string, string[]>(order.map((b) => [b.id, []]))
  const floor = new Map<string, number>()
  order.forEach((b, i) => {
    if (b.fixed) return
    const above = order.slice(0, i).filter((p) => overlapsX(p, b))
    preds.set(b.id, above)
    for (const p of above) if (!p.fixed) succs.get(p.id)!.push(b.id)
    const below = order.slice(i + 1).filter((f) => f.fixed && overlapsX(f, b)).map((f) => f.yIn - GUTTER_IN)
    floor.set(b.id, Math.min(area.bottom, ...below))
  })
  return { order, preds, succs, floor }
}

/** Every box below `id` in its stack (moving `id` down moves all of these). */
export function below(g: StackGraph, id: string): Set<string> {
  const seen = new Set<string>()
  const walk = (at: string) => { for (const s of g.succs.get(at) ?? []) if (!seen.has(s)) { seen.add(s); walk(s) } }
  walk(id)
  return seen
}

/** Every movable box above `id` in its stack. */
export function above(g: StackGraph, id: string): Set<string> {
  const seen = new Set<string>()
  const walk = (at: string) => { for (const p of g.preds.get(at) ?? []) if (!p.fixed && !seen.has(p.id)) { seen.add(p.id); walk(p.id) } }
  walk(id)
  return seen
}

/** Stack each movable box one gutter under the lowest box above it (or at the top margin). Heights are given. */
export function placeTops(g: StackGraph, heights: Map<string, number>, area: Area): Map<string, number> {
  const tops = new Map<string, number>()
  for (const b of g.order) {
    if (b.fixed) { tops.set(b.id, b.yIn); continue }
    const under = (g.preds.get(b.id) ?? []).map((p) => tops.get(p.id)! + (p.fixed ? p.hIn : heights.get(p.id)!) + GUTTER_IN)
    tops.set(b.id, grid(Math.max(area.top, ...under)))
  }
  return tops
}

/** Room left under each movable box before its floor; negative when it runs past it. */
export function slackOf(g: StackGraph, heights: Map<string, number>, tops: Map<string, number>): Map<string, number> {
  return new Map([...g.floor].map(([id, f]) => [id, grid(f - tops.get(id)! - heights.get(id)!)]))
}

const kindOf = (g: StackGraph, id: string) => g.order.find((b) => b.id === id)!.kind

/**
 * True when the boxes above `id` sit side by side (two of them share no width), so `id` spans several
 * columns. Such a box is a floor for all of them: an overflowing column takes height from itself, not from it.
 */
export function spansColumns(g: StackGraph, id: string): boolean {
  const preds = g.preds.get(id) ?? []
  return preds.some((a, i) => preds.some((b, j) => j > i && !overlapsX(a, b)))
}

/**
 * The boxes whose heights set where `id` sits: `id`, the box right above it that ends lowest, the one that
 * sets that box's place, and so on up to the top margin or a fixed box. Nearest first.
 */
export function criticalChain(g: StackGraph, heights: Map<string, number>, tops: Map<string, number>, id: string): string[] {
  const chain = [id]
  for (let at = id; ;) {
    const bottom = (p: Box) => tops.get(p.id)! + (p.fixed ? p.hIn : heights.get(p.id)!)
    const lowest = [...(g.preds.get(at) ?? [])].sort((a, b) => bottom(b) - bottom(a))[0]
    if (!lowest || lowest.fixed) return chain
    chain.push(lowest.id)
    at = lowest.id
  }
}

/**
 * The most `id` can grow without pushing any box past its floor. Each box below is pushed by at most the
 * growth, one inch for one inch, so growing by its full slack and then giving back the worst overrun is exact.
 */
function roomFor(g: StackGraph, heights: Map<string, number>, slack: Map<string, number>, area: Area, id: string): number {
  const most = slack.get(id)!
  if (most < 0.125 - EPS) return 0
  const trial = new Map(heights).set(id, heights.get(id)! + most)
  const worst = Math.min(0, ...slackOf(g, trial, placeTops(g, trial, area)).values())
  return gridDown(most + worst)
}

/**
 * One step of fill: if a box runs past its floor, shrink a photo or ad among the boxes that set its place
 * (never under MIN_FLEX_H_IN; a box that spans columns keeps its height); otherwise grow a photo or ad into
 * spare height above a floor. Returns the new heights, or null when nothing more can change.
 */
function fillStep(g: StackGraph, heights: Map<string, number>, area: Area): Map<string, number> | null {
  const tops = placeTops(g, heights, area)
  const slack = slackOf(g, heights, tops)
  const ids = [...slack.keys()]
  const flexible = (c: string) => isFlexible(kindOf(g, c))
  const best = (cands: { id: string; d: number }[]) =>
    cands.filter((c) => c.d >= 0.125 - EPS).sort((a, b) => b.d - a.d || Number(kindOf(g, b.id) === 'photo') - Number(kindOf(g, a.id) === 'photo'))[0]

  const over = ids.filter((id) => slack.get(id)! < -EPS).sort((a, b) => slack.get(a)! - slack.get(b)!)
  for (const id of over) {
    const need = -slack.get(id)!
    const chain = criticalChain(g, heights, tops, id).filter((c) => flexible(c) && !(c === id && spansColumns(g, id)))
    const pick = best(chain.map((c) => ({ id: c, d: gridDown(Math.min(gridUp(need), heights.get(c)! - MIN_FLEX_H_IN)) })))
    if (pick) return new Map(heights).set(pick.id, grid(heights.get(pick.id)! - pick.d))
  }
  if (over.length) return null

  const pick = best(ids.filter(flexible).map((c) => ({ id: c, d: roomFor(g, heights, slack, area, c) })))
  return pick ? new Map(heights).set(pick.id, grid(heights.get(pick.id)! + pick.d)) : null
}

/** Run fill steps until nothing changes. Returns the final heights and tops. */
export function fillStacks(g: StackGraph, start: Map<string, number>, area: Area): { heights: Map<string, number>; tops: Map<string, number> } {
  let heights = start
  for (let i = 0; i < 200; i += 1) {
    const next = fillStep(g, heights, area)
    if (!next) break
    heights = next
  }
  return { heights, tops: placeTops(g, heights, area) }
}
