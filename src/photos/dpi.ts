export const DPI_WARN = 200
export const DPI_FLOOR = 150

/** Print resolution of a photo scaled to cover a wIn x hIn box. */
export function effectiveDpi(photo: { widthPx: number; heightPx: number }, wIn: number, hIn: number): number {
  if (wIn <= 0 || hIn <= 0) return 0
  return Math.round(Math.min(photo.widthPx / wIn, photo.heightPx / hIn))
}

export function dpiStatus(dpi: number): 'ok' | 'warn' | 'error' {
  if (dpi < DPI_FLOOR) return 'error'
  return dpi < DPI_WARN ? 'warn' : 'ok'
}
