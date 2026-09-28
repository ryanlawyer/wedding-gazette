import { CONTENT_COLLECTIONS, emptyContentMap, getContent, withContent, type AnyContent, type ContentMap } from '@/domain/content'
import type { ContentType, PublicationDoc } from '@/domain/types'

/** Brief keys the printed page itself shows (masthead folio and ear). Everything else stays private. */
const PUBLIC_BRIEF_KEYS = ['weddingDate', 'town', 'weatherEar']

const refs = (doc: PublicationDoc) =>
  doc.pages.flatMap((p) => p.blocks).flatMap((b) => (b.content.type === 'ref' ? [b.content] : []))

export function placedPhotoIds(doc: PublicationDoc): Set<string> {
  return new Set(refs(doc).filter((r) => r.contentType === 'photo').map((r) => r.contentId))
}

const scrub = (type: ContentType, item: AnyContent): AnyContent => {
  if (type === 'article') return { ...item, aiTranscript: [] } as AnyContent
  if (type === 'photo') return { ...item, originalKey: '', variants: {} } as AnyContent
  return item
}

/** What a guest may see: only content placed on a page, with private fields removed. */
export function publicView(doc: PublicationDoc, content: ContentMap): { doc: PublicationDoc; content: ContentMap } {
  let visible = emptyContentMap()
  for (const r of refs(doc)) {
    const item = getContent(content, r.contentType, r.contentId)
    if (item && CONTENT_COLLECTIONS[r.contentType]) visible = withContent(visible, r.contentType, scrub(r.contentType, item) as never)
  }
  const brief = Object.fromEntries(Object.entries(doc.brief).filter(([k]) => PUBLIC_BRIEF_KEYS.includes(k)))
  return { doc: { ...doc, brief }, content: visible }
}
