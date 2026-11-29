import { describe, expect, it } from 'vitest'
import { toDoc, type PublicationRow } from './docMapper'

const row: PublicationRow = {
  id: 'pub1', slug: 'pub-1', title: 'Pub', mastheadText: 'The Pub',
  pageWidthIn: 11, pageHeightIn: 17, bleedIn: 0.125, safeIn: 0.375, revision: 0, publishedAt: null,
  theme: { fontDisplay: 'A', fontBody: 'B', fontSans: 'C', ink: '#000000', paper: '#ffffff', ruleWeightPt: 1 },
  brief: { names: 'R & N' },
  createdAt: new Date(), updatedAt: new Date(),
  pages: [
    { id: 'p2', publicationId: 'pub1', index: 1, name: null, background: 'paper', blocks: [] },
    { id: 'p1', publicationId: 'pub1', index: 0, name: 'Front', background: 'none', blocks: [
      { id: 'b2', pageId: 'p1', kind: 'story', xIn: 0, yIn: 0, wIn: 3, hIn: 3, rotationDeg: 0, z: 2, locked: false, style: {}, content: { type: 'placeholder' } },
      { id: 'b1', pageId: 'p1', kind: 'headline', xIn: 1, yIn: 2, wIn: 3, hIn: 1, rotationDeg: 0, z: 1, locked: false, style: {}, content: { type: 'text', text: 'Hi' } },
    ] },
  ],
}

describe('toDoc', () => {
  it('orders pages by index and blocks by z, and validates', () => {
    const doc = toDoc(row)
    expect(doc.pages.map((p) => p.id)).toEqual(['p1', 'p2'])
    expect(doc.pages[0].blocks.map((b) => b.id)).toEqual(['b1', 'b2'])
    expect(doc.pages[0].blocks[0]).toMatchObject({ kind: 'headline', content: { type: 'text', text: 'Hi' } })
    expect(doc.brief).toEqual({ names: 'R & N' })
    expect(doc.pages.map((p) => p.name)).toEqual(['Front', undefined])
  })
  it('throws on a corrupt block kind', () => {
    const bad = { ...row, pages: [{ ...row.pages[1], blocks: [{ ...row.pages[1].blocks[0], kind: 'nope' }] }] }
    expect(() => toDoc(bad)).toThrow()
  })
})
