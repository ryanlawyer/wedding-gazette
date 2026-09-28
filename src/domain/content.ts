import type { Block, ContentType, StyleValue } from './types'

export const SECTION_KINDS = [
  'front-page-lead', 'human-interest-feature', 'profile', 'wedding-announcement', 'editorial',
  'letters-to-the-editor', 'fake-display-ad', 'classifieds', 'horoscope', 'weather',
  'schedule-of-events', 'menu', 'police-blotter', 'sports-recap', 'obituary-of-bachelorhood', 'advice-column',
] as const
export type SectionKind = (typeof SECTION_KINDS)[number]

export const AD_KINDS = ['display', 'classified', 'sponsor'] as const
export type AdKind = (typeof AD_KINDS)[number]

export const EXTRA_KINDS = ['weather', 'horoscope', 'schedule', 'menu', 'index'] as const
export type ExtraKind = (typeof EXTRA_KINDS)[number]

export const PHOTO_TREATMENTS = ['halftone', 'grayscale', 'none'] as const
export type PhotoTreatment = (typeof PHOTO_TREATMENTS)[number]

export const PHOTO_VARIANTS = ['thumb', 'preview', 'print'] as const
export type PhotoVariant = (typeof PHOTO_VARIANTS)[number]

/** How a photo came to be: an editor upload, an AI illustration, or an AI restyle of an upload. */
export const PHOTO_SOURCES = ['upload', 'generated', 'stylized'] as const
export type PhotoSource = (typeof PHOTO_SOURCES)[number]

export interface TranscriptEntry {
  role: 'assistant' | 'user'
  kind: 'questions' | 'answers' | 'draft' | 'rewrite' | 'notes'
  text: string
  at: string
}

export interface Article {
  id: string
  publicationId: string
  sectionKind: SectionKind
  headline: string
  deck: string
  byline: string
  dateline: string
  /** Paragraphs separated by blank lines. */
  body: string
  pullQuote: string | null
  status: 'draft' | 'final'
  aiTranscript: TranscriptEntry[]
}

export interface Ad {
  id: string
  publicationId: string
  adKind: AdKind
  headline: string
  body: string
  imagePhotoId: string | null
  style: Record<string, StyleValue>
}

export interface Photo {
  id: string
  publicationId: string
  originalKey: string
  mime: string
  widthPx: number
  heightPx: number
  caption: string
  credit: string
  variants: Partial<Record<PhotoVariant, string>>
  treatment: PhotoTreatment
  /**
   * How the photo was made. AI results are 'generated' or 'stylized'; only 'upload' photos may be restyled.
   * Optional on the type (older fixtures omit it); the DB column is NOT NULL DEFAULT 'upload' and the repo always sets it.
   */
  source?: PhotoSource
  /** The prompt an AI photo was made from. Private: never exposed in the web edition. */
  prompt?: string | null
  /** For a 'stylized' photo, the upload it was redrawn from. Private: never exposed in the web edition. */
  sourcePhotoId?: string | null
}

export interface CrosswordWord {
  answer: string
  hint: string
  clue?: string
}

export interface Placement {
  answer: string
  row: number
  col: number
  dir: 'across' | 'down'
  number: number
}

export interface Crossword {
  id: string
  publicationId: string
  size: number
  symmetric: boolean
  seed: number
  words: CrosswordWord[]
  grid: (string | null)[][]
  placements: Placement[]
  unplaced: string[]
}

export interface Extra {
  id: string
  publicationId: string
  extraKind: ExtraKind
  data: Record<string, unknown>
}

export interface ContentByType {
  article: Article
  ad: Ad
  photo: Photo
  crossword: Crossword
  extra: Extra
}
export type ContentOf<T extends ContentType> = ContentByType[T]
export type AnyContent = ContentByType[ContentType]

export const CONTENT_COLLECTIONS = {
  article: 'articles', ad: 'ads', photo: 'photos', crossword: 'crosswords', extra: 'extras',
} as const satisfies Record<ContentType, string>

export interface ContentMap {
  articles: Record<string, Article>
  ads: Record<string, Ad>
  photos: Record<string, Photo>
  crosswords: Record<string, Crossword>
  extras: Record<string, Extra>
}

export function emptyContentMap(): ContentMap {
  return { articles: {}, ads: {}, photos: {}, crosswords: {}, extras: {} }
}

export function getContent<T extends ContentType>(content: ContentMap, type: T, id: string): ContentOf<T> | undefined {
  const collection = content[CONTENT_COLLECTIONS[type]] as Record<string, ContentOf<T>>
  return collection[id]
}

export function resolveRef(content: ContentMap, block: Block): AnyContent | undefined {
  if (block.content.type !== 'ref') return undefined
  return getContent(content, block.content.contentType, block.content.contentId)
}

/** Immutable insert/replace of one item. */
export function withContent<T extends ContentType>(content: ContentMap, type: T, item: ContentOf<T>): ContentMap {
  const key = CONTENT_COLLECTIONS[type]
  return { ...content, [key]: { ...content[key], [item.id]: item } }
}

/** Immutable removal of one item. */
export function withoutContent(content: ContentMap, type: ContentType, id: string): ContentMap {
  const key = CONTENT_COLLECTIONS[type]
  const rest = Object.fromEntries(Object.entries(content[key]).filter(([k]) => k !== id))
  return { ...content, [key]: rest }
}
