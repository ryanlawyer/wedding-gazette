// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { emptyContentMap, type ContentMap } from '@/domain/content'
import { createDoc, addBlock, newBlock, renamePage } from '@/domain/doc'
import { contentView, paperView, placedKeys } from './projection'

const content: ContentMap = {
  ...emptyContentMap(),
  articles: {
    a1: {
      id: 'a1', publicationId: 'p', sectionKind: 'editorial', headline: 'Big News', deck: 'd', byline: 'b', dateline: 'dl',
      body: 'Body text', pullQuote: null, status: 'draft',
      aiTranscript: [{ role: 'user', kind: 'notes', text: 'SECRET-TRANSCRIPT', at: 'now' }],
    },
  },
  photos: {
    ph1: {
      id: 'ph1', publicationId: 'p', originalKey: 'SECRET-KEY.jpg', mime: 'image/jpeg', widthPx: 100, heightPx: 80,
      caption: 'A kiss', credit: 'Aunt Pat', variants: { thumb: 'SECRET-VARIANT' }, treatment: 'halftone',
      source: 'generated', prompt: 'SECRET-PROMPT', sourcePhotoId: 'SECRET-SOURCE',
    },
  },
}

describe('contentView', () => {
  it('copies only allow-listed fields and marks placed content', () => {
    const base = createDoc({ slug: 's', title: 'T', mastheadText: 'T' })
    const doc = addBlock(base, base.pages[0].id, newBlock('story', { content: { type: 'ref', contentType: 'article', contentId: 'a1' } }))
    const json = JSON.stringify(contentView(content, placedKeys(doc)))
    for (const secret of ['SECRET-TRANSCRIPT', 'SECRET-KEY', 'SECRET-VARIANT', 'SECRET-PROMPT', 'SECRET-SOURCE', 'aiTranscript', 'originalKey', 'variants']) {
      expect(json).not.toContain(secret)
    }
    const view = contentView(content, placedKeys(doc))
    expect(view.articles?.[0]).toMatchObject({ id: 'a1', headline: 'Big News', body: 'Body text', placed: true })
    expect(view.photos?.[0]).toMatchObject({ id: 'ph1', caption: 'A kiss', credit: 'Aunt Pat', placed: false })
  })
  it('limits to one type', () => {
    expect(Object.keys(contentView(content, new Set(), 'photo'))).toEqual(['photos'])
  })
})

describe('paperView', () => {
  it('lists pages with names and boxes in inches', () => {
    const base = createDoc({ slug: 's', title: 'T', mastheadText: 'T' })
    let doc = renamePage(base, base.pages[1].id, 'Our story')
    doc = addBlock(doc, doc.pages[1].id, newBlock('story', { content: { type: 'text', text: 'Hello' } }))
    const view = paperView(doc, 7)
    expect(view.revision).toBe(7)
    expect(view.pages[1].name).toBe('Our story')
    expect(view.pages[0].name).toBeNull()
    expect(view.pages[1].boxes[0]).toMatchObject({ kind: 'story', locked: false, rotationDeg: 0, content: { type: 'text', text: 'Hello' } })
    expect(view.pages[1].boxes[0]).toHaveProperty('wIn')
  })
})
