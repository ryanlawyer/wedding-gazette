import { MIN_BLOCK_IN } from '@/domain/units'
import { CLUSTER_TOL_IN, EPS, grid, GUTTER_IN, MAX_GUTTER_IN, overlaps, overlapsY, type Area, type Box } from './geometry'

/**
 * Group nearly equal values into shared lines: sorted values within `tol` of a group's first value join it,
 * and the group's line is its mean on the 1/8 in grid. Returns each value's line.
 */
export function clusterLines(values: number[], tol = CLUSTER_TOL_IN): Map<number, number> {
  const sorted = [...new Set(values)].sort((a, b) => a - b)
  const groups: number[][] = []
  for (const v of sorted) {
    const g = groups[groups.length - 1]
    if (g && v - g[0] <= tol + EPS) g.push(v)
    else groups.push([v])
  }
  return new Map(groups.flatMap((g) => {
    const line = grid(g.reduce((s, v) => s + v, 0) / g.length)
    return g.map((v) => [v, line] as const)
  }))
}

/** Lines near the margin (and the outermost line) move onto it. */
function toMargins(lines: Map<number, number>, margin: number, outer: 'min' | 'max'): Map<number, number> {
  const values = [...lines.values()]
  if (values.length === 0) return lines
  const extreme = outer === 'min' ? Math.min(...values) : Math.max(...values)
  const near = (line: number) => line === extreme || Math.abs(line - margin) <= CLUSTER_TOL_IN + EPS
  return new Map([...lines].map(([v, line]) => [v, near(line) ? margin : line]))
}

/**
 * Line up the movable boxes across the page. Left edges that nearly line up share one line, as do right
 * edges; the outermost lines go to the safe-area margins; and each gap between side-by-side neighbours
 * becomes exactly one gutter, centred where the old gap was. Only x and width change. Fixed boxes stay, and a
 * box that would newly run into one keeps its old columns (snapped to the grid).
 */
export function alignColumns(boxes: Box[], area: Area): Box[] {
  const movable = boxes.filter((b) => !b.fixed)
  const lefts = toMargins(clusterLines(movable.map((b) => b.xIn)), area.left, 'min')
  const rights = toMargins(clusterLines(movable.map((b) => b.xIn + b.wIn)), area.right, 'max')
  const leftLine = new Map(lefts)
  const rightLine = new Map(rights)

  // Neighbours: side by side (they share some height), A to the left of B, and close enough to be a gutter.
  const done = new Set<string>()
  for (const a of movable) {
    for (const b of movable) {
      if (a === b || !overlapsY(a, b) || a.xIn + a.wIn / 2 >= b.xIn + b.wIn / 2) continue
      const r = rights.get(a.xIn + a.wIn)!
      const l = lefts.get(b.xIn)!
      const gap = l - r
      if (gap < -CLUSTER_TOL_IN - EPS || gap > MAX_GUTTER_IN + EPS) continue
      const rKey = `r${a.xIn + a.wIn}`, lKey = `l${b.xIn}`
      if (done.has(rKey) || done.has(lKey)) continue // a line already set by another gutter keeps that place
      const centre = grid((r + l) / 2)
      rightLine.set(a.xIn + a.wIn, grid(centre - GUTTER_IN / 2))
      leftLine.set(b.xIn, grid(centre + GUTTER_IN / 2))
      done.add(rKey); done.add(lKey)
    }
  }

  const fixed = boxes.filter((b) => b.fixed)
  return boxes.map((b) => {
    if (b.fixed) return b
    const x = leftLine.get(b.xIn)!
    const w = grid(rightLine.get(b.xIn + b.wIn)! - x)
    const next = { ...b, xIn: x, wIn: w }
    const hitsFixed = fixed.some((f) => overlaps(next, f) && !overlaps(b, f))
    return w >= MIN_BLOCK_IN - EPS && !hitsFixed ? next : { ...b, xIn: grid(b.xIn), wIn: grid(b.wIn) }
  })
}
