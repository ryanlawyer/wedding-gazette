import { GRID_IN } from '@/domain/units'
import type { RearrangeRequest, RearrangeResult } from './schemas'

const floorGrid = (v: number): number => Math.floor(v / GRID_IN + 1e-9) * GRID_IN

/**
 * Deterministic stand-in for the model: the movable boxes in two equal columns, in their current top-to-bottom
 * order, each placed in the shorter column. Heights are kept (Tidy fits them afterwards). Fixed boxes are left
 * out, and the columns start under the lowest fixed box that spans the top.
 */
export function fakeRearrange(req: RearrangeRequest): RearrangeResult {
  const s = req.safeIn
  const top = Math.max(s, ...req.boxes.filter((b) => b.fixed && b.yIn < s + 1).map((b) => b.yIn + b.hIn + 0.25))
  const colW = floorGrid((req.pageWidthIn - 2 * s - 0.25) / 2)
  const depth = [top, top]
  const movable = req.boxes.filter((b) => !b.fixed).sort((a, b) => a.yIn - b.yIn || a.xIn - b.xIn)
  return {
    boxes: movable.map((b) => {
      const c = depth[0] <= depth[1] ? 0 : 1
      const yIn = depth[c]
      depth[c] = yIn + b.hIn + 0.25
      return { blockId: b.id, xIn: s + c * (colW + 0.25), yIn, wIn: colW, hIn: b.hIn, columns: b.kind === 'story' ? 2 : null, headlinePt: null }
    }),
  }
}
