/**
 * How the print PDF is laid out.
 * - press: each sheet is trim + bleed on every side, the page drawn at full size (the default).
 * - vendor: each sheet is exactly the trim size with no bleed, and the page is shrunk and centered so all
 *   of it sits inside a white VENDOR_MARGIN_IN margin (MakeMyNewspaper's rule for 11 x 17 tabloids).
 */
export const PRINT_FORMATS = ['press', 'vendor'] as const
export type PrintFormat = (typeof PRINT_FORMATS)[number]

/** The white margin MakeMyNewspaper asks for on every side of a page, in inches. */
export const VENDOR_MARGIN_IN = 0.5

/** Read the print format from a query value. Anything but "vendor" means the normal press PDF. */
export function parsePrintFormat(value: unknown): PrintFormat {
  return value === 'vendor' ? 'vendor' : 'press'
}

interface PageBox { pageWidthIn: number; pageHeightIn: number; safeIn: number }

/**
 * The uniform scale that fits the page's safe area (where the layout's content sits) inside the vendor
 * margin. Never above 1: a page whose content already clears the margin keeps its size.
 */
export function vendorScale({ pageWidthIn, pageHeightIn, safeIn }: PageBox, marginIn = VENDOR_MARGIN_IN): number {
  const fitW = (pageWidthIn - 2 * marginIn) / (pageWidthIn - 2 * safeIn)
  const fitH = (pageHeightIn - 2 * marginIn) / (pageHeightIn - 2 * safeIn)
  return Math.min(1, fitW, fitH)
}
