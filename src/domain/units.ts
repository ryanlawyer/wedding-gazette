export const SCREEN_DPI = 96
export const GRID_IN = 0.125
export const NUDGE_IN = 1 / 16
export const NUDGE_BIG_IN = 0.25
export const MIN_BLOCK_IN = 0.25
export const ZOOM_MIN = 0.25
export const ZOOM_MAX = 2

export function inToPx(inches: number, zoom = 1): number {
  return inches * SCREEN_DPI * zoom
}

export function pxToIn(px: number, zoom = 1): number {
  return px / (SCREEN_DPI * zoom)
}

export function snapIn(value: number, gridIn = GRID_IN): number {
  return Math.round(value / gridIn) * gridIn
}

/** Round to 1/10000 in: exact for every 1/16 in multiple, removes float noise. */
export function roundIn(value: number): number {
  return Math.round(value * 10000) / 10000
}
