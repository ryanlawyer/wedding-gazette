import type { Block } from './types'

/**
 * A picture inside a story box, with the article text wrapping around it. It lives in the story block's
 * style (flat keys, like `columns` and `dropCap`), so it is saved with the page JSON and needs no migration.
 */
export const INLINE_PHOTO_KEYS = {
  photoId: 'inlinePhotoId',
  side: 'inlinePhotoSide',
  width: 'inlinePhotoWidth',
  caption: 'inlinePhotoCaption',
  shape: 'inlinePhotoShape',
} as const

export const INLINE_PHOTO_SIDES = ['left', 'right'] as const
export type InlinePhotoSide = (typeof INLINE_PHOTO_SIDES)[number]

/** Width as a percent of one text column. A float cannot be wider than the column it sits in. */
export const INLINE_PHOTO_WIDTHS = [33, 50, 67, 100] as const
export const DEFAULT_INLINE_PHOTO_WIDTH = 50

/** Crop shape: the picture fills a fixed shape, centered and cropped, or keeps the photo's own shape. */
export const INLINE_PHOTO_SHAPES = ['own', 'square', 'wide', 'tall'] as const
export type InlinePhotoShape = (typeof INLINE_PHOTO_SHAPES)[number]
export const DEFAULT_INLINE_PHOTO_SHAPE: InlinePhotoShape = 'own'
/** Width over height of each fixed shape, as a CSS aspect-ratio value. */
export const INLINE_PHOTO_RATIOS: Record<Exclude<InlinePhotoShape, 'own'>, string> = { square: '1 / 1', wide: '3 / 2', tall: '2 / 3' }

export interface InlinePhoto {
  photoId: string
  side: InlinePhotoSide
  widthPct: number
  showCaption: boolean
  shape: InlinePhotoShape
}

const shapeOf = (v: unknown): InlinePhotoShape =>
  INLINE_PHOTO_SHAPES.find((s) => s === v) ?? DEFAULT_INLINE_PHOTO_SHAPE

const clampWidth = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(100, Math.max(20, v)) : DEFAULT_INLINE_PHOTO_WIDTH

/** The inline photo a story block shows, or null when it has none. Only story blocks carry one. */
export function inlinePhotoOf(block: Block): InlinePhoto | null {
  if (block.kind !== 'story') return null
  const photoId = block.style[INLINE_PHOTO_KEYS.photoId]
  if (typeof photoId !== 'string' || !photoId) return null
  return {
    photoId,
    side: block.style[INLINE_PHOTO_KEYS.side] === 'left' ? 'left' : 'right',
    widthPct: clampWidth(block.style[INLINE_PHOTO_KEYS.width]),
    showCaption: block.style[INLINE_PHOTO_KEYS.caption] !== false,
    shape: shapeOf(block.style[INLINE_PHOTO_KEYS.shape]),
  }
}

/** The block's style with every inline-photo key removed. */
export function withoutInlinePhoto(style: Block['style']): Block['style'] {
  const keys = new Set<string>(Object.values(INLINE_PHOTO_KEYS))
  return Object.fromEntries(Object.entries(style).filter(([k]) => !keys.has(k)))
}

/** Gap between story columns in inches. Matches `column-gap` on `.gz-story` in newspaper.css. */
export const STORY_COLUMN_GAP_IN = 0.16

/** The printed size of a story's picture in inches: its share of one column, and the height its crop shape gives it. */
export function inlinePhotoSizeIn(
  block: Block, inline: InlinePhoto, photo: { widthPx: number; heightPx: number },
): { widthIn: number; heightIn: number } {
  const columns = Math.min(4, Math.max(1, Math.round(Number(block.style.columns ?? 2)) || 2))
  const columnIn = Math.max(0, (block.wIn - STORY_COLUMN_GAP_IN * (columns - 1)) / columns)
  const widthIn = columnIn * (inline.widthPct / 100)
  const ratio = inline.shape === 'square' ? 1 : inline.shape === 'wide' ? 3 / 2 : inline.shape === 'tall' ? 2 / 3
    : photo.widthPx > 0 && photo.heightPx > 0 ? photo.widthPx / photo.heightPx : 1
  return { widthIn, heightIn: widthIn / ratio }
}
