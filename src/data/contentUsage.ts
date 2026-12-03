import { inlinePhotosOf } from '@/domain/inlinePhoto'
import type { Block, ContentType } from '@/domain/types'
import { prisma } from './prisma'
import { getDoc } from './publicationRepo'

/** Where the saved paper still uses a piece of content. */
export type ContentUse = { kind: 'page'; pageNumber: number } | { kind: 'ad' }

/**
 * Finds a use of this content in the SAVED paper: a block on a page that references it, or (for a photo)
 * a story box that shows it inside the article or an ad in the same paper that shows it. Returns the first
 * one found, or null when nothing uses it.
 */
export async function findContentUse(publicationId: string, type: ContentType, id: string): Promise<ContentUse | null> {
  const doc = await getDoc(publicationId)
  const uses = (b: Block): boolean =>
    (b.content.type === 'ref' && b.content.contentType === type && b.content.contentId === id)
    // A picture inside a story box counts as a use of that photo.
    || (type === 'photo' && inlinePhotosOf(b).some((p) => p.photoId === id))
  const pageIndex = doc?.pages.findIndex((page) => page.blocks.some(uses)) ?? -1
  if (pageIndex >= 0) return { kind: 'page', pageNumber: pageIndex + 1 }

  if (type === 'photo') {
    const ad = await prisma.ad.findFirst({ where: { publicationId, imagePhotoId: id }, select: { id: true } })
    if (ad) return { kind: 'ad' }
  }
  return null
}

const LABELS: Record<ContentType, string> = {
  photo: 'photo', article: 'story', ad: 'ad', extra: 'extra', crossword: 'crossword',
}

/** A plain sentence for the editor, e.g. "That photo is used on page 2. Remove it from the page first." */
export function contentUseMessage(type: ContentType, use: ContentUse): string {
  const label = LABELS[type]
  return use.kind === 'page'
    ? `That ${label} is used on page ${use.pageNumber}. Remove it from the page first.`
    : `That ${label} is used in an ad. Remove it from the ad first.`
}
