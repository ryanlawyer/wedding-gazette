import { describe, expect, it } from 'vitest'
import { emptyContentMap, type Ad, type Article, type Photo } from '@/domain/content'
import { addBlock, createDoc, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { newInlinePhoto, withInlinePhotos } from '@/domain/inlinePhoto'
import type { PublicationDoc } from '@/domain/types'
import { placedPhotoIds, publicView } from './publicView'

const art = (id: string): Article => ({
  id, publicationId: 'p', sectionKind: 'profile', headline: id, deck: '', byline: '', dateline: '', body: 'b', pullQuote: null, status: 'draft',
  aiTranscript: [{ role: 'user', kind: 'answers', text: 'secret', at: 'now' }],
})
const photo = (id: string, extra: Partial<Photo> = {}): Photo => ({
  id, publicationId: 'p', originalKey: `p/${id}/original.jpg`, mime: 'image/jpeg', widthPx: 1, heightPx: 1, caption: '', credit: '',
  variants: { preview: `p/${id}/preview.jpg` }, treatment: 'halftone', source: 'upload', prompt: null, sourcePhotoId: null, ...extra,
})
const ad = (id: string, imagePhotoId: string | null): Ad => ({ id, publicationId: 'p', adKind: 'display', headline: id, body: '', imagePhotoId, style: {} })

describe('publicView', () => {
  it('strips page names from the public doc', () => {
    const base = createDoc({ slug: 's', title: 'T' }, sequentialIds())
    const doc: PublicationDoc = { ...base, pages: base.pages.map((p, i) => (i === 0 ? { ...p, name: 'Our private joke' } : p)) }
    const view = publicView(doc, emptyContentMap())
    expect(view.doc.pages).toHaveLength(4)
    expect(view.doc.pages.some((p) => 'name' in p)).toBe(false)
    expect(JSON.stringify(view)).not.toContain('Our private joke')
  })
  it('keeps only placed content, strips transcripts and storage keys, and trims the brief', () => {
    let doc: PublicationDoc = { ...createDoc({ slug: 's', title: 'T' }, sequentialIds()), brief: { weddingDate: 'June 6', town: 'Asheville', insideJokes: 'private' } }
    doc = addBlock(doc, 'id-1', newBlock('story', { content: { type: 'ref', contentType: 'article', contentId: 'placed' } }))
    doc = addBlock(doc, 'id-2', newBlock('photo', { content: { type: 'ref', contentType: 'photo', contentId: 'ph1' } }))
    const content = { ...emptyContentMap(), articles: { placed: art('placed'), draft: art('draft') }, photos: { ph1: photo('ph1'), ph2: photo('ph2') } }

    const view = publicView(doc, content)
    expect(Object.keys(view.content.articles)).toEqual(['placed'])
    expect(view.content.articles.placed.aiTranscript).toEqual([])
    expect(Object.keys(view.content.photos)).toEqual(['ph1'])
    expect(view.content.photos.ph1.originalKey).toBe('')
    expect(view.doc.brief).toEqual({ weddingDate: 'June 6', town: 'Asheville' })
    expect(placedPhotoIds(doc, content)).toEqual(new Set(['ph1']))
  })

  it('exposes a placed ad\'s illustration but not an unplaced ad\'s, and scrubs its private fields', () => {
    let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
    doc = addBlock(doc, 'id-1', newBlock('ad', { content: { type: 'ref', contentType: 'ad', contentId: 'placedAd' } }))
    const content = {
      ...emptyContentMap(),
      ads: { placedAd: ad('placedAd', 'gen1'), looseAd: ad('looseAd', 'gen2') },
      photos: {
        gen1: photo('gen1', { source: 'generated', prompt: 'a bakery', sourcePhotoId: 'orig-1', credit: 'Illustration' }),
        gen2: photo('gen2', { source: 'generated', prompt: 'unused', sourcePhotoId: 'orig-2', credit: 'Illustration' }),
      },
    }

    const view = publicView(doc, content)
    expect(Object.keys(view.content.photos)).toEqual(['gen1'])
    expect(view.content.photos.gen1.prompt).toBeNull()
    expect(view.content.photos.gen1.sourcePhotoId).toBeNull()
    expect(view.content.photos.gen1.originalKey).toBe('')
    expect(view.content.photos.gen1.variants).toEqual({})
    expect(placedPhotoIds(doc, content)).toEqual(new Set(['gen1']))
  })

  it('does not expose content when a block\'s kind does not match its ref (renderer would never show it)', () => {
    let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
    // A story block pointing at an ad, and a rule block pointing at a photo: neither renders, so both stay private.
    doc = addBlock(doc, 'id-1', newBlock('story', { content: { type: 'ref', contentType: 'ad', contentId: 'placedAd' } }))
    doc = addBlock(doc, 'id-2', newBlock('rule', { content: { type: 'ref', contentType: 'photo', contentId: 'ph1' } }))
    const content = {
      ...emptyContentMap(),
      ads: { placedAd: ad('placedAd', 'gen1') },
      photos: { gen1: photo('gen1', { source: 'generated' }), ph1: photo('ph1') },
    }

    const view = publicView(doc, content)
    expect(view.content.photos).toEqual({})
    expect(view.content.ads).toEqual({})
    expect(placedPhotoIds(doc, content)).toEqual(new Set())
  })

  it('exposes the picture inside a placed story box, scrubbed, but not one in a story that renders nothing', () => {
    let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
    const storyWith = (contentId: string, inlinePhotoId: string) => newBlock('story', {
      content: { type: 'ref', contentType: 'article', contentId }, style: { inlinePhotoId, inlinePhotoSide: 'left' },
    })
    doc = addBlock(doc, 'id-1', storyWith('placed', 'in1'))
    // A missing article and an empty article both render nothing, so their pictures stay private.
    doc = addBlock(doc, 'id-1', storyWith('missing', 'in2'))
    doc = addBlock(doc, 'id-1', storyWith('empty', 'in3'))
    const content = {
      ...emptyContentMap(),
      articles: { placed: art('placed'), empty: { ...art('empty'), headline: '', body: '' } },
      photos: { in1: photo('in1'), in2: photo('in2'), in3: photo('in3'), loose: photo('loose') },
    }

    const view = publicView(doc, content)
    expect(Object.keys(view.content.photos)).toEqual(['in1'])
    expect(view.content.photos.in1.originalKey).toBe('')
    expect(view.content.photos.in1.variants).toEqual({})
    expect(placedPhotoIds(doc, content)).toEqual(new Set(['in1']))
  })

  it('exposes every picture of a story that holds several, and none of an empty story', () => {
    let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
    const storyWith = (contentId: string, ids: string[]) => newBlock('story', {
      content: { type: 'ref', contentType: 'article', contentId },
      style: withInlinePhotos({}, ids.map((id, i) => newInlinePhoto(id, i))),
    })
    doc = addBlock(doc, 'id-1', storyWith('placed', ['in1', 'in2']))
    doc = addBlock(doc, 'id-1', storyWith('empty', ['in3', 'in4']))
    const content = {
      ...emptyContentMap(),
      articles: { placed: art('placed'), empty: { ...art('empty'), headline: '', body: '' } },
      photos: { in1: photo('in1'), in2: photo('in2'), in3: photo('in3'), in4: photo('in4') },
    }
    const view = publicView(doc, content)
    expect(Object.keys(view.content.photos).sort()).toEqual(['in1', 'in2'])
    expect(view.content.photos.in2.originalKey).toBe('')
    expect(placedPhotoIds(doc, content)).toEqual(new Set(['in1', 'in2']))
  })

  describe('pull quotes', () => {
    const quoteOf = (contentId: string) => newBlock('pullquote', { content: { type: 'ref', contentType: 'article', contentId } })
    const storyOf = (contentId: string) => newBlock('story', { content: { type: 'ref', contentType: 'article', contentId } })
    const draft = (id: string): Article => ({
      ...art(id), publicationId: 'secret-pub', sectionKind: 'obituary-of-bachelorhood', headline: 'Secret headline', deck: 'Secret deck', byline: 'Secret byline', dateline: 'Secret dateline',
      body: 'The unfinished draft body', pullQuote: 'A line worth quoting', status: 'final',
    })

    it('exposes only the pull quote of an article that no story box places', () => {
      const doc = addBlock(createDoc({ slug: 's', title: 'T' }, sequentialIds()), 'id-1', quoteOf('a1'))
      const view = publicView(doc, { ...emptyContentMap(), articles: { a1: draft('a1') } })

      const quoted = view.content.articles.a1
      expect(quoted.id).toBe('a1')
      expect(quoted.pullQuote).toBe('A line worth quoting')
      expect([quoted.headline, quoted.deck, quoted.byline, quoted.dateline, quoted.body]).toEqual(['', '', '', '', ''])
      expect(quoted.aiTranscript).toEqual([])
    })

    it.each([
      ['quote first', [quoteOf, storyOf]],
      ['story first', [storyOf, quoteOf]],
    ])('keeps an article in full when a story box places it (%s)', (_order, makers) => {
      const doc = makers.reduce((d, make) => addBlock(d, 'id-1', make('a1')), createDoc({ slug: 's', title: 'T' }, sequentialIds()))
      const view = publicView(doc, { ...emptyContentMap(), articles: { a1: draft('a1') } })

      expect(view.content.articles.a1).toEqual({ ...draft('a1'), aiTranscript: [] })
    })

    it('never serializes the draft text of a quote-only article into what a guest receives', () => {
      const doc = addBlock(createDoc({ slug: 's', title: 'T' }, sequentialIds()), 'id-1', quoteOf('a1'))
      const json = JSON.stringify(publicView(doc, { ...emptyContentMap(), articles: { a1: draft('a1') } }))

      expect(json).toContain('A line worth quoting')
      for (const secret of ['secret-pub', 'obituary-of-bachelorhood', 'The unfinished draft body', 'Secret headline', 'Secret deck', 'Secret byline', 'Secret dateline']) {
        expect(json).not.toContain(secret)
      }
    })
  })
})
