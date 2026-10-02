import type { Block } from '@/domain/types'
import { GRID_IN, MIN_BLOCK_IN, roundIn, snapIn } from '@/domain/units'

/** Screen px (at `scale` px per inch) -> snapped inches. Zoom-independent by construction. */
export function commitDrag(leftPx: number, topPx: number, scale: number, gridIn = GRID_IN): { xIn: number; yIn: number } {
  return { xIn: roundIn(snapIn(leftPx / scale, gridIn)), yIn: roundIn(snapIn(topPx / scale, gridIn)) }
}

/** At least this much of a dragged block stays on the sheet so it can be grabbed again. */
export const MIN_VISIBLE_IN = 0.5

interface Sheet { pageWidthIn: number; pageHeightIn: number; bleedIn: number }

/** Limits a dragged position so a strip of the block stays on the sheet (trim plus bleed); full-bleed placement is untouched. */
export function keepReachable(pos: { xIn: number; yIn: number }, size: { wIn: number; hIn: number }, sheet: Sheet): { xIn: number; yIn: number } {
  const axis = (v: number, length: number, page: number) => {
    const visible = Math.min(MIN_VISIBLE_IN, length)
    return roundIn(Math.min(page + sheet.bleedIn - visible, Math.max(-sheet.bleedIn - (length - visible), v)))
  }
  return { xIn: axis(pos.xIn, size.wIn, sheet.pageWidthIn), yIn: axis(pos.yIn, size.hIn, sheet.pageHeightIn) }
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
