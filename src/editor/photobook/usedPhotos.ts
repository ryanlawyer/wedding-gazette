import type { ContentMap } from '@/domain/content'
import type { PublicationDoc } from '@/domain/types'

/** Ids of photos placed in a photo box, or used as an ad's picture. */
export function usedPhotoIds(doc: PublicationDoc | null, content: ContentMap): ReadonlySet<string> {
  const used = new Set<string>()
  for (const page of doc?.pages ?? []) {
    for (const block of page.blocks) {
      if (block.content.type !== 'ref') continue
      if (block.content.contentType === 'photo') used.add(block.content.contentId)
      if (block.content.contentType === 'ad') {
        const imageId = content.ads[block.content.contentId]?.imagePhotoId
        if (imageId) used.add(imageId)
      }
    }
  }
  return used
}
