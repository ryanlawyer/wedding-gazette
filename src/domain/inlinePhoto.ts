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

/**
 * Where a picture sits. 'left' and 'right' float it inside one text column. 'span' draws it under the
 * headline, deck and byline, across all the story's columns, centered, with the text below it.
 */
export const INLINE_PHOTO_SIDES = ['left', 'right', 'span'] as const
export type InlinePhotoSide = (typeof INLINE_PHOTO_SIDES)[number]
/** Only the story's first picture may span; a later one saved as 'span' reads as 'right'. */
export const isSpanning = (p: InlinePhoto): boolean => p.side === 'span'

/** Width as a whole percent of one text column, or of the full story width for a spanning picture. */
export const MIN_INLINE_PHOTO_WIDTH = 20
export const MAX_INLINE_PHOTO_WIDTH = 100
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
  typeof v === 'number' && Number.isFinite(v)
    ? Math.min(MAX_INLINE_PHOTO_WIDTH, Math.max(MIN_INLINE_PHOTO_WIDTH, Math.round(v))) : DEFAULT_INLINE_PHOTO_WIDTH

const afterOf = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(MAX_AFTER, Math.max(0, Math.round(v))) : 0

/** One picture from loosely typed values, or null when it names no photo. */
function pictureFrom(v: Record<string, unknown>): InlinePhoto | null {
  if (typeof v.photoId !== 'string' || !v.photoId) return null
  return {
    photoId: v.photoId,
    side: v.side === 'left' || v.side === 'span' ? v.side : 'right',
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
    // Only the first picture may span the story: two stacked at the top would each take the whole header room.
    .map((p, i) => (i > 0 && isSpanning(p) ? { ...p, side: 'right' as const } : p))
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

/**
 * The change for a new side. Moving into or out of 'span' also resets the size, because the percent is of a
 * different width: a spanning picture starts full width, a floated one at the usual half column.
 */
export function sidePatch(picture: InlinePhoto, side: InlinePhotoSide): Partial<InlinePhoto> {
  const spanChange = (side === 'span') !== isSpanning(picture)
  if (!spanChange) return { side }
  return { side, widthPct: side === 'span' ? MAX_INLINE_PHOTO_WIDTH : DEFAULT_INLINE_PHOTO_WIDTH }
}

/** A story body split into paragraphs at blank lines, as the page prints them. Pictures are placed by these numbers. */
export const storyParagraphs = (body: string): string[] => body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)

/** Gap between story columns in inches. Matches `column-gap` on `.gz-story` in newspaper.css. */
export const STORY_COLUMN_GAP_IN = 0.16

/**
 * Height kept free above and below a picture in a story column, in inches: its margins, plus room for a caption.
 * A picture taller than the box minus this is scaled down, so it never runs past the bottom of the box.
 */
const FIT_RESERVE_IN = { caption: 0.5, plain: 0.15 }
/**
 * A spanning picture also leaves room for a few lines of text under it: three lines of 9.5 pt type at 1.28
 * line height, about 0.5 in. Matches SPAN_TEXT_RESERVE_EM in InlineFigure.
 */
const SPAN_TEXT_RESERVE_IN = 0.5

type PhotoSize = { widthPx: number; heightPx: number }

const columnWidthIn = (block: Block): number => {
  const columns = Math.min(4, Math.max(1, Math.round(Number(block.style.columns ?? 2)) || 2))
  return Math.max(0, (block.wIn - STORY_COLUMN_GAP_IN * (columns - 1)) / columns)
}

/** Width over height of the printed picture: its crop shape, or the photo's own shape. */
export const inlinePhotoRatio = (inline: InlinePhoto, photo: PhotoSize): number => ratioOf(inline, photo)
const ratioOf = (inline: InlinePhoto, photo: PhotoSize): number =>
  inline.shape === 'square' ? 1 : inline.shape === 'wide' ? 3 / 2 : inline.shape === 'tall' ? 2 / 3
    : photo.widthPx > 0 && photo.heightPx > 0 ? photo.widthPx / photo.heightPx : 1

/** The width a picture's percent is taken of: one text column, or the whole story for a spanning picture. */
const baseWidthIn = (block: Block, inline: InlinePhoto): number => (isSpanning(inline) ? Math.max(0, block.wIn) : columnWidthIn(block))

/**
 * The width the picture prints at, as a percent of its column (of the story width when it spans): the size the editor chose, or smaller when the
 * picture at that size would be taller than the story box. Whole percent, so the page and the panel agree.
 * This counts the whole box height; the page also caps each picture by the column height left under the
 * headline, which only the browser can measure (see InlineFigure).
 */
export function fittedWidthPct(block: Block, inline: InlinePhoto, photo: PhotoSize): number {
  const columnIn = baseWidthIn(block, inline)
  if (columnIn <= 0) return inline.widthPct
  const reserveIn = (inline.showCaption ? FIT_RESERVE_IN.caption : FIT_RESERVE_IN.plain) + (isSpanning(inline) ? SPAN_TEXT_RESERVE_IN : 0)
  const roomIn = Math.max(0, block.hIn - reserveIn)
  const rawPct = ((roomIn * ratioOf(inline, photo)) / columnIn) * 100
  // Whole percent in the normal case; an extreme portrait that needs less than 1% keeps its exact fraction.
  const fitPct = rawPct >= 1 ? Math.floor(rawPct) : rawPct
  return Math.max(0, Math.min(inline.widthPct, fitPct))
}

/** The printed size of a story's picture in inches, after any scaling down to fit the box. */
export function inlinePhotoSizeIn(block: Block, inline: InlinePhoto, photo: PhotoSize): { widthIn: number; heightIn: number } {
  const widthIn = baseWidthIn(block, inline) * (fittedWidthPct(block, inline, photo) / 100)
  return { widthIn, heightIn: widthIn / ratioOf(inline, photo) }
}
