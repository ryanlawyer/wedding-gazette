import type { Block } from './types'

/**
 * Pictures inside a story box, with the article text wrapping around each one. They live in the story block's
 * style, so they are saved with the page JSON and need no migration. A style value is a string, number or
 * boolean, so the list is stored as JSON text under one key. Stories saved before the list existed carry one
 * picture as flat keys; those are still read, and the next edit rewrites them as the list.
 */
export const INLINE_PHOTOS_KEY = 'inlinePhotos'

/** The flat keys of the single picture a story carried before the list existed. Read only. */
export const INLINE_PHOTO_KEYS = {
  photoId: 'inlinePhotoId',
  side: 'inlinePhotoSide',
  width: 'inlinePhotoWidth',
  caption: 'inlinePhotoCaption',
  shape: 'inlinePhotoShape',
} as const

/** The most pictures one story holds. */
export const MAX_INLINE_PHOTOS = 4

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

/** The highest paragraph number a picture can follow. Past the story's last paragraph it sits at the end. */
const MAX_AFTER = 999

export interface InlinePhoto {
  photoId: string
  side: InlinePhotoSide
  widthPct: number
  showCaption: boolean
  shape: InlinePhotoShape
  /** Where it sits in the text: 0 is the start of the story, N is after paragraph N. */
  after: number
}

const shapeOf = (v: unknown): InlinePhotoShape =>
  INLINE_PHOTO_SHAPES.find((s) => s === v) ?? DEFAULT_INLINE_PHOTO_SHAPE

const clampWidth = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(100, Math.max(20, v)) : DEFAULT_INLINE_PHOTO_WIDTH

const afterOf = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(MAX_AFTER, Math.max(0, Math.round(v))) : 0

/** One picture from loosely typed values, or null when it names no photo. */
function pictureFrom(v: Record<string, unknown>): InlinePhoto | null {
  if (typeof v.photoId !== 'string' || !v.photoId) return null
  return {
    photoId: v.photoId,
    side: v.side === 'left' ? 'left' : 'right',
    widthPct: clampWidth(v.widthPct),
    showCaption: v.showCaption !== false,
    shape: shapeOf(v.shape),
    after: afterOf(v.after),
  }
}

function parseList(text: string): InlinePhoto[] {
  let raw: unknown
  try { raw = JSON.parse(text) } catch { return [] }
  if (!Array.isArray(raw)) return []
  return raw
    .filter((v): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v))
    .map(pictureFrom)
    .filter((p): p is InlinePhoto => p !== null)
    .slice(0, MAX_INLINE_PHOTOS)
}

function legacyPicture(style: Block['style']): InlinePhoto | null {
  return pictureFrom({
    photoId: style[INLINE_PHOTO_KEYS.photoId],
    side: style[INLINE_PHOTO_KEYS.side],
    widthPct: style[INLINE_PHOTO_KEYS.width],
    showCaption: style[INLINE_PHOTO_KEYS.caption],
    shape: style[INLINE_PHOTO_KEYS.shape],
    after: 0,
  })
}

/** The pictures a story block shows, in list order. Only story blocks carry them. */
export function inlinePhotosOf(block: Block): InlinePhoto[] {
  if (block.kind !== 'story') return []
  const list = block.style[INLINE_PHOTOS_KEY]
  if (typeof list === 'string') return parseList(list)
  const single = legacyPicture(block.style)
  return single ? [single] : []
}

/** The block's style with every picture key removed, list and old flat keys alike. */
export function withoutInlinePhoto(style: Block['style']): Block['style'] {
  const keys = new Set<string>([INLINE_PHOTOS_KEY, ...Object.values(INLINE_PHOTO_KEYS)])
  return Object.fromEntries(Object.entries(style).filter(([k]) => !keys.has(k)))
}

/** The block's style holding exactly these pictures (at most four), in the list shape. */
export function withInlinePhotos(style: Block['style'], pictures: readonly InlinePhoto[]): Block['style'] {
  const rest = withoutInlinePhoto(style)
  const kept = pictures.slice(0, MAX_INLINE_PHOTOS)
  return kept.length ? { ...rest, [INLINE_PHOTOS_KEY]: JSON.stringify(kept) } : rest
}

/** A new picture with the defaults a story's first picture has always had. */
export const newInlinePhoto = (photoId: string, after = 0): InlinePhoto => ({
  photoId, side: 'right', widthPct: DEFAULT_INLINE_PHOTO_WIDTH, showCaption: true, shape: DEFAULT_INLINE_PHOTO_SHAPE, after: afterOf(after),
})

/** A story body split into paragraphs at blank lines, as the page prints them. Pictures are placed by these numbers. */
export const storyParagraphs = (body: string): string[] => body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)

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
