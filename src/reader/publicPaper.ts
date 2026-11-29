import { getReaderDocBySlug } from '@/data/publicationRepo'
import type { PublicationDoc } from '@/domain/types'

/** Pure: is the paper public at `now`? A future time (a later embargo) stays private until it passes. */
export const isPublished = (publishedAt: Date | null, now: Date): boolean =>
  publishedAt !== null && publishedAt.getTime() <= now.getTime()

/**
 * The paper with this slug if it is published, else null. Every /read and /api/read path loads the
 * paper only through this, so a private paper looks exactly like a slug that does not exist.
 */
export async function findPublishedDoc(slug: string): Promise<PublicationDoc | null> {
  const found = await getReaderDocBySlug(slug)
  return found && isPublished(found.publishedAt, new Date()) ? found.doc : null
}
