import { describe, expect, it } from 'vitest'
import { createDoc } from '../doc'
import { sequentialIds } from '../ids'
import { docSchema } from '../schema'
import { placeTemplate, TEMPLATES } from './index'

describe('page templates', () => {
  it('ships the five v1 page templates', () => {
    expect(TEMPLATES.map((t) => t.id)).toEqual(['front-page', 'society-page', 'classifieds', 'extras', 'puzzles'])
  })
  it('keeps every block inside the 0.375 in safe area of an 11 x 17 page', () => {
    for (const t of TEMPLATES) {
      for (const b of t.blocks) {
        expect(b.xIn).toBeGreaterThanOrEqual(0.375)
        expect(b.yIn).toBeGreaterThanOrEqual(0.375)
        expect(b.xIn + b.wIn).toBeLessThanOrEqual(10.625 + 1e-9)
        expect(b.yIn + b.hIn).toBeLessThanOrEqual(16.625 + 1e-9)
      }
    }
  })
  it('places a template onto a page with the given content ids, replacing what was there', () => {
    const doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
    const front = TEMPLATES[0]
    const ids = front.blocks.map((_, i) => (front.blocks[i].seed && 'type' in front.blocks[i].seed! ? `c${i}` : null))
    const placed = placeTemplate(doc, doc.pages[0].id, front, ids, sequentialIds('b'))
    const blocks = placed.pages[0].blocks
    expect(blocks).toHaveLength(front.blocks.length)
    expect(blocks.find((b) => b.kind === 'masthead')).toBeDefined()
    expect(blocks.filter((b) => b.content.type === 'ref')).toHaveLength(ids.filter(Boolean).length)
    expect(docSchema.safeParse(placed).success).toBe(true)
  })
})

describe('front-page banner', () => {
  it('uses the couple names from the brief', () => {
    const doc = { ...createDoc({ slug: 's', title: 'T' }, sequentialIds()), brief: { couple: 'Ryan and Nicole' } }
    const placed = placeTemplate(doc, doc.pages[0].id, TEMPLATES[0], [], sequentialIds('b'))
    const banner = placed.pages[0].blocks.find((b) => b.kind === 'headline')!
    expect(banner.content).toEqual({ type: 'text', text: "RYAN AND NICOLE: 'I DO'" })
  })
})
