import { CONTENT_COLLECTIONS, type ContentMap } from '@/domain/content'
import type { Block, BlockContent, ContentType, PublicationDoc } from '@/domain/types'

/**
 * What Claude may see. Every shape here is an allow-list: fields are copied by name, never spread,
 * so a column added to the database later stays hidden until someone adds it on purpose.
 * Never exposed: Article.aiTranscript, Photo.originalKey, Photo.variants, Photo.prompt, Photo.sourcePhotoId.
 */

const boxContent = (c: BlockContent) => {
  switch (c.type) {
    case 'text': return { type: 'text' as const, text: c.text }
    case 'ref': return { type: 'ref' as const, contentType: c.contentType, contentId: c.contentId }
    default: return { type: 'placeholder' as const }
  }
}

/** Column count and headline size of a story box, only when set. */
export const storyStyleView = (b: Block) => {
  if (b.kind !== 'story') return {}
  const { columns, headSizePt, dropCap } = b.style
  return {
    ...(typeof columns === 'number' && { columns }),
    ...(typeof headSizePt === 'number' && { headlineSizePt: headSizePt }),
    ...(dropCap === false && { dropCap: false }),
  }
}

const box = (b: Block) => ({
  id: b.id, kind: b.kind, xIn: b.xIn, yIn: b.yIn, wIn: b.wIn, hIn: b.hIn,
  rotationDeg: b.rotationDeg, z: b.z, locked: b.locked, content: boxContent(b.content),
  ...storyStyleView(b),
})

export function paperView(doc: PublicationDoc, revision: number | null) {
  const t = doc.theme
  return {
    id: doc.id, title: doc.title, mastheadText: doc.mastheadText, revision,
    pageWidthIn: doc.pageWidthIn, pageHeightIn: doc.pageHeightIn, bleedIn: doc.bleedIn, safeIn: doc.safeIn,
    theme: {
      preset: t.preset, fontMasthead: t.fontMasthead, fontDisplay: t.fontDisplay, fontBody: t.fontBody, fontSans: t.fontSans,
      ink: t.ink, paper: t.paper, ruleWeightPt: t.ruleWeightPt, columnRules: t.columnRules, headlineCase: t.headlineCase,
    },
    pages: doc.pages.map((p) => ({
      index: p.index, name: p.name ?? null, background: p.background, boxes: p.blocks.map(box),
    })),
  }
}

export const paperSummary = (doc: PublicationDoc, updatedAt: Date) => ({
  id: doc.id, title: doc.title, era: doc.theme.preset, pageCount: doc.pages.length, updatedAt: updatedAt.toISOString(),
})

/** "type:id" for every content item a box points at. */
export function placedKeys(doc: PublicationDoc): Set<string> {
  const keys = doc.pages.flatMap((p) => p.blocks).flatMap((b) => (b.content.type === 'ref' ? [`${b.content.contentType}:${b.content.contentId}`] : []))
  return new Set(keys)
}

export function contentView(content: ContentMap, placed: Set<string>, only?: ContentType) {
  const isPlaced = (type: ContentType, id: string) => placed.has(`${type}:${id}`)
  const want = (type: ContentType) => only === undefined || only === type
  return {
    ...(want('article') && {
      [CONTENT_COLLECTIONS.article]: Object.values(content.articles).map((a) => ({
        id: a.id, sectionKind: a.sectionKind, headline: a.headline, deck: a.deck, byline: a.byline, dateline: a.dateline,
        body: a.body, pullQuote: a.pullQuote, status: a.status, placed: isPlaced('article', a.id),
      })),
    }),
    ...(want('ad') && {
      [CONTENT_COLLECTIONS.ad]: Object.values(content.ads).map((a) => ({
        id: a.id, adKind: a.adKind, headline: a.headline, body: a.body, imagePhotoId: a.imagePhotoId, placed: isPlaced('ad', a.id),
      })),
    }),
    ...(want('extra') && {
      [CONTENT_COLLECTIONS.extra]: Object.values(content.extras).map((x) => ({
        id: x.id, extraKind: x.extraKind, data: x.data, placed: isPlaced('extra', x.id),
      })),
    }),
    ...(want('crossword') && {
      [CONTENT_COLLECTIONS.crossword]: Object.values(content.crosswords).map((x) => ({
        id: x.id, size: x.size, words: x.words.map((w) => ({ answer: w.answer, hint: w.hint, clue: w.clue ?? null })),
        grid: x.grid, placements: x.placements, unplaced: x.unplaced, placed: isPlaced('crossword', x.id),
      })),
    }),
    ...(want('photo') && {
      [CONTENT_COLLECTIONS.photo]: Object.values(content.photos).map((p) => ({
        id: p.id, caption: p.caption, credit: p.credit, widthPx: p.widthPx, heightPx: p.heightPx, mime: p.mime,
        treatment: p.treatment, source: p.source ?? 'upload', placed: isPlaced('photo', p.id),
      })),
    }),
  }
}
