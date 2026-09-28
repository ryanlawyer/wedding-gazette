import type { AdKind, ExtraKind, SectionKind } from '../content'
import { newBlock } from '../doc'
import { defaultId, type IdFn } from '../ids'
import type { BlockKind, PublicationDoc, StyleValue } from '../types'

export type TemplateSeed =
  | { type: 'article'; sectionKind: SectionKind }
  | { type: 'ad'; adKind: AdKind }
  | { type: 'extra'; extraKind: ExtraKind; title: string }
  | { type: 'crossword' }
  | { text: string }

export interface TemplateBlock {
  kind: BlockKind
  xIn: number
  yIn: number
  wIn: number
  hIn: number
  style?: Record<string, StyleValue>
  seed?: TemplateSeed
}

export interface PageTemplate {
  id: string
  name: string
  description: string
  blocks: TemplateBlock[]
}

const banner = (text: string): TemplateBlock => ({
  kind: 'headline', xIn: 0.375, yIn: 0.375, wIn: 10.25, hIn: 0.9, style: { sizePt: 52, reversed: true, align: 'center' }, seed: { text },
})

/** Geometry follows the 11 x 17 in tabloid with a 0.375 in safe margin. */
export const TEMPLATES: PageTemplate[] = [
  {
    id: 'front-page', name: 'Front page', description: 'Masthead, banner headline, big photo, lead story, two features, an ad, and the index.',
    blocks: [
      { kind: 'masthead', xIn: 0.375, yIn: 0.375, wIn: 10.25, hIn: 2 },
      { kind: 'headline', xIn: 0.375, yIn: 2.5, wIn: 10.25, hIn: 2.2, style: { sizePt: 84 }, seed: { text: "{COUPLE}: 'I DO'" } },
      { kind: 'photo', xIn: 0.375, yIn: 4.875, wIn: 6.25, hIn: 5 },
      { kind: 'story', xIn: 0.375, yIn: 10.125, wIn: 6.25, hIn: 5.375, style: { columns: 3, headSizePt: 24 }, seed: { type: 'article', sectionKind: 'front-page-lead' } },
      { kind: 'story', xIn: 6.875, yIn: 4.875, wIn: 3.75, hIn: 4.125, style: { columns: 2, headSizePt: 40, kicker: 'The Families' }, seed: { type: 'article', sectionKind: 'human-interest-feature' } },
      { kind: 'story', xIn: 6.875, yIn: 9.25, wIn: 3.75, hIn: 3.5, style: { columns: 2, headSizePt: 40, kicker: 'The Wedding Party' }, seed: { type: 'article', sectionKind: 'profile' } },
      { kind: 'ad', xIn: 6.875, yIn: 13, wIn: 3.75, hIn: 3.625, seed: { type: 'ad', adKind: 'display' } },
      { kind: 'extra', xIn: 0.375, yIn: 15.625, wIn: 6.25, hIn: 1, seed: { type: 'extra', extraKind: 'index', title: 'Inside Today' } },
    ],
  },
  {
    id: 'society-page', name: 'Society page', description: 'Features about family and friends with photos, a pull quote, and letters to the editor.',
    blocks: [
      banner('THE SOCIETY PAGE'),
      { kind: 'photo', xIn: 0.375, yIn: 1.5, wIn: 5, hIn: 4 },
      { kind: 'story', xIn: 5.625, yIn: 1.5, wIn: 5, hIn: 7, style: { columns: 2, headSizePt: 36 }, seed: { type: 'article', sectionKind: 'human-interest-feature' } },
      { kind: 'story', xIn: 0.375, yIn: 5.75, wIn: 5, hIn: 5, style: { columns: 2, headSizePt: 32 }, seed: { type: 'article', sectionKind: 'profile' } },
      { kind: 'pullquote', xIn: 0.375, yIn: 11, wIn: 5, hIn: 1.5, seed: { text: '"The best decision either of them ever made."' } },
      { kind: 'photo', xIn: 5.625, yIn: 8.75, wIn: 5, hIn: 3.75 },
      { kind: 'story', xIn: 0.375, yIn: 12.75, wIn: 10.25, hIn: 3.875, style: { columns: 4, headSizePt: 28 }, seed: { type: 'article', sectionKind: 'letters-to-the-editor' } },
    ],
  },
  {
    id: 'classifieds', name: 'Ads & classifieds', description: 'Display ads, a sponsor box, and a column of comic classifieds.',
    blocks: [
      banner('CLASSIFIEDS'),
      { kind: 'ad', xIn: 0.375, yIn: 1.5, wIn: 5, hIn: 4.5, seed: { type: 'ad', adKind: 'display' } },
      { kind: 'ad', xIn: 5.625, yIn: 1.5, wIn: 5, hIn: 4.5, seed: { type: 'ad', adKind: 'display' } },
      { kind: 'story', xIn: 0.375, yIn: 6.25, wIn: 6.75, hIn: 10.375, style: { columns: 3, headSizePt: 28, dropCap: false }, seed: { type: 'article', sectionKind: 'classifieds' } },
      { kind: 'ad', xIn: 7.375, yIn: 6.25, wIn: 3.25, hIn: 5, seed: { type: 'ad', adKind: 'sponsor' } },
      { kind: 'ad', xIn: 7.375, yIn: 11.5, wIn: 3.25, hIn: 5.125, seed: { type: 'ad', adKind: 'display' } },
    ],
  },
  {
    id: 'extras', name: 'Extras', description: 'Weather, horoscope, schedule of events, menu, police blotter, and an advice column.',
    blocks: [
      banner('THE EXTRAS'),
      { kind: 'extra', xIn: 0.375, yIn: 1.5, wIn: 3.25, hIn: 4, seed: { type: 'extra', extraKind: 'weather', title: 'The Weather' } },
      { kind: 'extra', xIn: 3.875, yIn: 1.5, wIn: 6.75, hIn: 7, seed: { type: 'extra', extraKind: 'horoscope', title: 'Your Stars' } },
      { kind: 'extra', xIn: 0.375, yIn: 5.75, wIn: 3.25, hIn: 6, seed: { type: 'extra', extraKind: 'schedule', title: 'Order of Events' } },
      { kind: 'extra', xIn: 3.875, yIn: 8.75, wIn: 6.75, hIn: 4, seed: { type: 'extra', extraKind: 'menu', title: 'Tonight’s Menu' } },
      { kind: 'story', xIn: 0.375, yIn: 12, wIn: 3.25, hIn: 4.625, style: { columns: 1, headSizePt: 22, kicker: 'Police Blotter' }, seed: { type: 'article', sectionKind: 'police-blotter' } },
      { kind: 'story', xIn: 3.875, yIn: 13, wIn: 6.75, hIn: 3.625, style: { columns: 2, headSizePt: 26, kicker: 'Ask the Newlyweds' }, seed: { type: 'article', sectionKind: 'advice-column' } },
    ],
  },
  {
    id: 'puzzles', name: 'Puzzles (back page)', description: 'A crossword built from your words, a comic sports recap, and an ad.',
    blocks: [
      banner('PUZZLES & PASTIMES'),
      { kind: 'crossword', xIn: 0.375, yIn: 1.5, wIn: 10.25, hIn: 10, seed: { type: 'crossword' } },
      { kind: 'story', xIn: 0.375, yIn: 11.75, wIn: 5, hIn: 4.875, style: { columns: 2, headSizePt: 28, kicker: 'Sports' }, seed: { type: 'article', sectionKind: 'sports-recap' } },
      { kind: 'ad', xIn: 5.625, yIn: 11.75, wIn: 5, hIn: 4.875, seed: { type: 'ad', adKind: 'display' } },
    ],
  },
]

export const getTemplate = (id: string): PageTemplate | undefined => TEMPLATES.find((t) => t.id === id)

/**
 * Replace a page's blocks with the template's. `contentIds[i]` is the id of the
 * content created for block i (null when the block has no content seed).
 */
export function placeTemplate(doc: PublicationDoc, pageId: string, template: PageTemplate, contentIds: (string | null)[], id: IdFn = defaultId): PublicationDoc {
  const blocks = template.blocks.map((tb, i) => {
    const seed = tb.seed
    const contentId = contentIds[i]
    const content = seed && 'text' in seed
      ? { type: 'text' as const, text: seed.text.replace('{COUPLE}', (doc.brief.couple?.trim() || 'The happy couple').toUpperCase()) }
      : seed && contentId ? { type: 'ref' as const, contentType: seed.type, contentId } : { type: 'placeholder' as const }
    return newBlock(tb.kind, { xIn: tb.xIn, yIn: tb.yIn, wIn: tb.wIn, hIn: tb.hIn, style: { ...(tb.style ?? {}) }, content, z: i + 1 }, id)
  })
  return { ...doc, pages: doc.pages.map((p) => (p.id === pageId ? { ...p, blocks } : p)) }
}

/** API input for the content a template seed creates. */
export function seedInput(seed: Exclude<TemplateSeed, { text: string }>): Record<string, unknown> {
  switch (seed.type) {
    case 'article': return { sectionKind: seed.sectionKind }
    case 'ad': return { adKind: seed.adKind }
    case 'extra': return { extraKind: seed.extraKind, data: { title: seed.title, items: [] } }
    case 'crossword': return {}
  }
}
