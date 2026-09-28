import type { Block } from '@/domain/types'
import { GRID_IN, MIN_BLOCK_IN, roundIn, snapIn } from '@/domain/units'

/** Screen px (at `scale` px per inch) -> snapped inches. Zoom-independent by construction. */
export function commitDrag(leftPx: number, topPx: number, scale: number, gridIn = GRID_IN): { xIn: number; yIn: number } {
  return { xIn: roundIn(snapIn(leftPx / scale, gridIn)), yIn: roundIn(snapIn(topPx / scale, gridIn)) }
}

export function commitResize(widthPx: number, heightPx: number, leftPx: number, topPx: number, scale: number, gridIn = GRID_IN) {
  const { xIn, yIn } = commitDrag(leftPx, topPx, scale, gridIn)
  return {
    xIn, yIn,
    wIn: roundIn(Math.max(MIN_BLOCK_IN, snapIn(widthPx / scale, gridIn))),
    hIn: roundIn(Math.max(MIN_BLOCK_IN, snapIn(heightPx / scale, gridIn))),
  }
}

export function commitRotate(deg: number): number {
  const r = ((deg % 360) + 360) % 360
  return Math.round(r * 10) / 10
}

export function nudged(block: Block, dxIn: number, dyIn: number): { xIn: number; yIn: number } {
  return { xIn: roundIn(block.xIn + dxIn), yIn: roundIn(block.yIn + dyIn) }
}
