import { CONTENT_COLLECTIONS, emptyContentMap, getContent, withContent, type Ad, type AnyContent, type Article, type ContentMap } from '@/domain/content'
import { inlinePhotosOf } from '@/domain/inlinePhoto'
import type { Block, BlockKind, ContentType, PublicationDoc } from '@/domain/types'

/** Brief keys the printed page itself shows (masthead folio and ear). Everything else stays private. */
const PUBLIC_BRIEF_KEYS = ['weddingDate', 'town', 'weatherEar']

/**
 * The content type each block kind actually renders. A block's `kind` and its ref's `contentType` can disagree
 * (the schema stores them independently); the renderer dispatches by kind, so a mismatched ref never appears on
 * the page. The web edition must expose only what renders, or a malformed block could leak an unrelated record.
 */
const KIND_CONTENT: Partial<Record<BlockKind, ContentType>> = {
  story: 'article', pullquote: 'article', photo: 'photo', ad: 'ad', extra: 'extra', crossword: 'crossword',
}
const rendersRef = (kind: BlockKind, contentType: ContentType): boolean => KIND_CONTENT[kind] === contentType

const placedBlocks = (doc: PublicationDoc): Block[] => doc.pages.flatMap((p) => p.blocks)

/** Placed refs the page actually renders, each paired with the kind of the block that placed it. */
const renderedRefs = (doc: PublicationDoc) =>
  placedBlocks(doc).flatMap((b) => (b.content.type === 'ref' && rendersRef(b.kind, b.content.contentType) ? [b.content] : []))

/**
 * Photo ids shown inside placed story boxes. Each picture renders only with the story's article, and only when
 * that article has a headline or body (as StoryBlock does), so any other story box exposes no inline photo.
 */
const inlinePhotoIds = (doc: PublicationDoc, content: ContentMap): string[] =>
  placedBlocks(doc).flatMap((b) => {
    const pictures = inlinePhotosOf(b)
    if (!pictures.length || b.content.type !== 'ref' || !rendersRef(b.kind, b.content.contentType)) return []
    const article = getContent(content, 'article', b.content.contentId)
    return article && (article.headline || article.body) ? pictures.map((p) => p.photoId) : []
  })

/**
 * Photo ids a guest may fetch: photos placed directly on a page, pictures inside placed story boxes, plus the
 * illustration of any placed ad (an ad's illustration is referenced by the ad, not by a block, so it needs the
 * content map to be found).
 */
export function placedPhotoIds(doc: PublicationDoc, content: ContentMap): Set<string> {
  const ids = new Set<string>(inlinePhotoIds(doc, content))
  for (const ref of renderedRefs(doc)) {
    if (ref.contentType === 'photo') ids.add(ref.contentId)
    if (ref.contentType === 'ad') {
      const ad = getContent(content, 'ad', ref.contentId)
      if (ad?.imagePhotoId) ids.add(ad.imagePhotoId)
    }
  }
  return ids
}

/** Article ids a placed story box renders in full. Any other placed article renders only as a pull quote. */
const storyArticleIds = (doc: PublicationDoc): Set<string> =>
  new Set(placedBlocks(doc).flatMap((b) =>
    b.kind === 'story' && b.content.type === 'ref' && b.content.contentType === 'article' ? [b.content.contentId] : []))

/**
 * A pull-quote box shows only the quote, so an article placed only that way exposes its id and quote. Built
 * field by field, never spread, so a field added to Article later stays private until someone decides otherwise.
 * The other fields are fixed placeholders the Article type requires; they say nothing about the real article.
 */
const quoteOnly = (article: Article): Article => ({
  id: article.id, publicationId: '', sectionKind: 'editorial', headline: '', deck: '', byline: '', dateline: '',
  body: '', pullQuote: article.pullQuote, status: 'draft', aiTranscript: [],
})

const scrub = (type: ContentType, item: AnyContent): AnyContent => {
  if (type === 'article') return { ...item, aiTranscript: [] } as AnyContent
  // Storage keys and the private AI provenance (prompt, source photo) never reach the web edition.
  if (type === 'photo') return { ...item, originalKey: '', variants: {}, prompt: null, sourcePhotoId: null } as AnyContent
  return item
}

/** What a guest may see: only content a page actually renders, with private fields removed. */
export function publicView(doc: PublicationDoc, content: ContentMap): { doc: PublicationDoc; content: ContentMap } {
  let visible = emptyContentMap()
  const addPhoto = (id: string) => {
    const photo = getContent(content, 'photo', id)
    if (photo) visible = withContent(visible, 'photo', scrub('photo', photo) as never)
  }
  const stories = storyArticleIds(doc)
  for (const ref of renderedRefs(doc)) {
    const item = getContent(content, ref.contentType, ref.contentId)
    if (!item || !CONTENT_COLLECTIONS[ref.contentType]) continue
    const shown = ref.contentType === 'article' && !stories.has(ref.contentId) ? quoteOnly(item as Article) : item
    visible = withContent(visible, ref.contentType, scrub(ref.contentType, shown) as never)
    // A placed ad's illustration is content the page shows, so it joins the public photos.
    if (ref.contentType === 'ad' && (item as Ad).imagePhotoId) addPhoto((item as Ad).imagePhotoId as string)
  }
  // A picture inside a placed story box is shown on the page too.
  for (const id of inlinePhotoIds(doc, content)) addPhoto(id)
  const brief = Object.fromEntries(Object.entries(doc.brief).filter(([k]) => PUBLIC_BRIEF_KEYS.includes(k)))
  // A page name is editor metadata, like the brief: the web edition never carries it.
  const pages = doc.pages.map(({ name: _name, ...page }) => page)
  return { doc: { ...doc, brief, pages }, content: visible }
}
