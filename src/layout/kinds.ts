import type { BlockKind, ContentType } from '@/domain/types'

/**
 * The content type each block kind can be auto-filled with. Kept local to the layout feature (not shared
 * with the reader) so auto-fill never places a record a box would not render. Matches the W1-4b spec:
 * story→article, photo→photo, ad→ad, extra→extra, crossword→crossword.
 */
export const BLOCK_CONTENT_TYPE: Partial<Record<BlockKind, ContentType>> = {
  story: 'article',
  photo: 'photo',
  ad: 'ad',
  extra: 'extra',
  crossword: 'crossword',
}

/** True when a placeholder of this block kind should be filled with this content type. */
export function fillsType(kind: BlockKind, contentType: string): contentType is ContentType {
  return BLOCK_CONTENT_TYPE[kind] === contentType
}
