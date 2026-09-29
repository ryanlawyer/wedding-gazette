import type { TemplateBlock } from '@/domain/templates'
import { GRID_IN } from '@/domain/units'
import type { GenerateRequest, GenerateResult } from './schemas'

const floorGrid = (v: number): number => Math.floor(v / GRID_IN + 1e-9) * GRID_IN

/** Deal the kinds into `cols` columns (left to right, one at a time) and stack each column top to bottom. */
function columns(req: GenerateRequest, cols: number): TemplateBlock[] {
  const gap = GRID_IN
  const areaW = req.pageWidthIn - req.safeIn * 2
  const areaH = req.pageHeightIn - req.safeIn * 2
  const colW = floorGrid((areaW - gap * (cols - 1)) / cols)
  const lanes = Array.from({ length: cols }, (_, c) => req.kinds.filter((_, i) => i % cols === c))
  return lanes.flatMap((lane, c) => {
    const h = floorGrid((areaH - gap * (lane.length - 1)) / Math.max(1, lane.length))
    return lane.map((kind, r): TemplateBlock => ({ kind, xIn: req.safeIn + c * (colW + gap), yIn: req.safeIn + r * (h + gap), wIn: colW, hIn: h }))
  })
}

/** Deterministic stand-in for the model: the page's kinds as one, two, and three stacked columns. */
export function fakeLayouts(req: GenerateRequest): GenerateResult {
  return { layouts: [1, 2, 3].map((cols) => ({ blocks: columns(req, cols) })) }
}
