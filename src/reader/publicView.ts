import { CONTENT_COLLECTIONS, emptyContentMap, getContent, withContent, type Ad, type AnyContent, type ContentMap } from '@/domain/content'
import type { BlockKind, ContentType, PublicationDoc } from '@/domain/types'

/** Brief keys the printed page itself shows (masthead folio and ear). Everything else stays private. */
const PUBLIC_BRIEF_KEYS = ['weddingDate', 'town', 'weatherEar']

/** Placed refs, each paired with the kind of the block that placed it (a block's kind and its ref type can disagree). */
const refs = (doc: PublicationDoc) =>
  doc.pages.flatMap((p) => p.blocks).flatMap((b) => (b.content.type === 'ref' ? [{ kind: b.kind, ref: b.content }] : []))

/** Only an ad shown by an actual ad block puts its illustration on the page. */
const showsAdIllustration = (kind: BlockKind, contentType: ContentType): boolean => kind === 'ad' && contentType === 'ad'

/**
 * Photo ids a guest may fetch: photos placed directly on a page, plus the illustration of any placed ad
 * (an ad's illustration is referenced by the ad, not by a block, so it needs the content map to be found).
 */
export function placedPhotoIds(doc: PublicationDoc, content: ContentMap): Set<string> {
  const ids = new Set<string>()
  for (const { kind, ref } of refs(doc)) {
    if (ref.contentType === 'photo') ids.add(ref.contentId)
    if (showsAdIllustration(kind, ref.contentType)) {
      const ad = getContent(content, 'ad', ref.contentId)
      if (ad?.imagePhotoId) ids.add(ad.imagePhotoId)
    }
  }
  return ids
}

const scrub = (type: ContentType, item: AnyContent): AnyContent => {
  if (type === 'article') return { ...item, aiTranscript: [] } as AnyContent
  // Storage keys and the private AI provenance (prompt, source photo) never reach the web edition.
  if (type === 'photo') return { ...item, originalKey: '', variants: {}, prompt: null, sourcePhotoId: null } as AnyContent
  return item
}

/** What a guest may see: only content placed on a page, with private fields removed. */
export function publicView(doc: PublicationDoc, content: ContentMap): { doc: PublicationDoc; content: ContentMap } {
  let visible = emptyContentMap()
  const addPhoto = (id: string) => {
    const photo = getContent(content, 'photo', id)
    if (photo) visible = withContent(visible, 'photo', scrub('photo', photo) as never)
  }
  for (const { kind, ref } of refs(doc)) {
    const item = getContent(content, ref.contentType, ref.contentId)
    if (!item || !CONTENT_COLLECTIONS[ref.contentType]) continue
    visible = withContent(visible, ref.contentType, scrub(ref.contentType, item) as never)
    // A placed ad's illustration is content the page shows, so it joins the public photos — but only when a real ad block placed it.
    if (showsAdIllustration(kind, ref.contentType) && (item as Ad).imagePhotoId) addPhoto((item as Ad).imagePhotoId as string)
  }
  const brief = Object.fromEntries(Object.entries(doc.brief).filter(([k]) => PUBLIC_BRIEF_KEYS.includes(k)))
  return { doc: { ...doc, brief }, content: visible }
}
