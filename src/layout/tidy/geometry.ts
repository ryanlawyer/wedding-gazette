import type { Block, BlockKind, PublicationDoc } from '@/domain/types'
import { GRID_IN } from '@/domain/units'

/** The space between two neighbouring boxes, across and down. */
export const GUTTER_IN = 0.25
/** Box edges closer than this are treated as one shared column line. */
export const CLUSTER_TOL_IN = 0.375
/** Side-by-side boxes further apart than this are not neighbours, so their gap is left alone. */
export const MAX_GUTTER_IN = 1
/** Photos and ads never shrink below this height when Tidy makes room. */
export const MIN_FLEX_H_IN = 1

export const EPS = 1e-6

/** One box as Tidy sees it. A fixed box (locked or rotated) never moves; others treat it as an obstacle. */
export interface Box {
  id: string
  kind: BlockKind
  xIn: number
  yIn: number
  wIn: number
  hIn: number
  fixed: boolean
}

/** The safe area's four edges, in inches from the page's top-left corner. */
export interface Area { left: number; top: number; right: number; bottom: number }

export const safeArea = (doc: Pick<PublicationDoc, 'pageWidthIn' | 'pageHeightIn' | 'safeIn'>): Area => ({
  left: doc.safeIn, top: doc.safeIn, right: doc.pageWidthIn - doc.safeIn, bottom: doc.pageHeightIn - doc.safeIn,
})

export const isFixed = (b: Block): boolean => b.locked || b.rotationDeg % 360 !== 0

/** The box as drawn: a rotated block turns about its centre, so its bounds are the turned box's. */
export function drawnBounds(b: Block): { xIn: number; yIn: number; wIn: number; hIn: number } {
  const rad = (b.rotationDeg * Math.PI) / 180
  const w = Math.abs(b.wIn * Math.cos(rad)) + Math.abs(b.hIn * Math.sin(rad))
  const h = Math.abs(b.wIn * Math.sin(rad)) + Math.abs(b.hIn * Math.cos(rad))
  return { xIn: b.xIn + b.wIn / 2 - w / 2, yIn: b.yIn + b.hIn / 2 - h / 2, wIn: w, hIn: h }
}

export const toBox = (b: Block): Box => {
  const fixed = isFixed(b)
  const r = fixed ? drawnBounds(b) : b
  return { id: b.id, kind: b.kind, xIn: r.xIn, yIn: r.yIn, wIn: r.wIn, hIn: r.hIn, fixed }
}

export const spanOverlap = (a0: number, a1: number, b0: number, b1: number): boolean => a0 < b1 - EPS && b0 < a1 - EPS

export const overlapsX = (a: Box, b: Box): boolean => spanOverlap(a.xIn, a.xIn + a.wIn, b.xIn, b.xIn + b.wIn)
export const overlapsY = (a: Box, b: Box): boolean => spanOverlap(a.yIn, a.yIn + a.hIn, b.yIn, b.yIn + b.hIn)
export const overlaps = (a: Box, b: Box): boolean => overlapsX(a, b) && overlapsY(a, b)

export const inside = (b: Box, area: Area): boolean =>
  b.xIn >= area.left - EPS && b.yIn >= area.top - EPS && b.xIn + b.wIn <= area.right + EPS && b.yIn + b.hIn <= area.bottom + EPS

/** Round to the 1/8 in grid, removing float noise. */
export const grid = (v: number): number => Math.round(Math.round(v / GRID_IN) * GRID_IN * 10000) / 10000
/** Round down to the 1/8 in grid. */
export const gridDown = (v: number): number => grid(Math.floor(v / GRID_IN + 1e-9) * GRID_IN)
/** Round up to the 1/8 in grid. */
export const gridUp = (v: number): number => grid(Math.ceil(v / GRID_IN - 1e-9) * GRID_IN)

/** Photos and ads can take or give height without leaving blank space inside them. */
export const isFlexible = (kind: BlockKind): boolean => kind === 'photo' || kind === 'ad'
