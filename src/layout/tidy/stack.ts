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

/** How far `id` can grow (positive) or must shrink: the least slack of it and everything below it. */
const roomUnder = (g: StackGraph, slack: Map<string, number>, id: string): number =>
  Math.min(slack.get(id)!, ...[...below(g, id)].map((s) => slack.get(s)!))

/**
 * One step of fill: if a box runs past its floor, shrink a photo or ad in its stack (never under
 * MIN_FLEX_H_IN); otherwise give a bottom box's spare height to a photo or ad in its stack. Returns the new
 * heights, or null when nothing more can change.
 */
function fillStep(g: StackGraph, heights: Map<string, number>, area: Area): Map<string, number> | null {
  const tops = placeTops(g, heights, area)
  const slack = slackOf(g, heights, tops)
  const ids = [...slack.keys()]
  const chainOf = (id: string) => [id, ...above(g, id)].filter((c) => isFlexible(kindOf(g, c)))
  const best = (cands: { id: string; d: number }[]) =>
    cands.filter((c) => c.d >= 0.125 - EPS).sort((a, b) => b.d - a.d || Number(kindOf(g, b.id) === 'photo') - Number(kindOf(g, a.id) === 'photo'))[0]

  const over = ids.filter((id) => slack.get(id)! < -EPS).sort((a, b) => slack.get(a)! - slack.get(b)!)
  for (const id of over) {
    const need = -slack.get(id)!
    const pick = best(chainOf(id).map((c) => ({ id: c, d: gridDown(Math.min(gridUp(need), heights.get(c)! - MIN_FLEX_H_IN)) })))
    if (pick) return new Map(heights).set(pick.id, grid(heights.get(pick.id)! - pick.d))
  }
  if (over.length) return null

  const bottoms = ids.filter((id) => (g.succs.get(id) ?? []).length === 0 && slack.get(id)! >= 0.125 - EPS)
  for (const id of bottoms) {
    const pick = best(chainOf(id).map((c) => ({ id: c, d: gridDown(roomUnder(g, slack, c)) })))
    if (pick) return new Map(heights).set(pick.id, grid(heights.get(pick.id)! + pick.d))
  }
  return null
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
