import { describe, expect, it } from 'vitest'
import { emptyContentMap, type Ad, type Article } from '@/domain/content'
import { addBlock, createDoc, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { placedArticles } from './articles'

const art = (id: string, headline: string): Article => ({
  id, publicationId: 'p', sectionKind: 'profile', headline, deck: '', byline: '', dateline: '', body: 'x', pullQuote: null, status: 'draft', aiTranscript: [],
})

describe('placedArticles', () => {
  it('lists placed stories in reading order, once each, skipping unplaced and empty ones', () => {
    let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
    const ref = (id: string) => ({ type: 'ref' as const, contentType: 'article' as const, contentId: id })
    doc = addBlock(doc, 'id-2', newBlock('story', { yIn: 1, content: ref('b') }))
    doc = addBlock(doc, 'id-1', newBlock('story', { yIn: 5, content: ref('a2') }))
    doc = addBlock(doc, 'id-1', newBlock('story', { yIn: 1, content: ref('a1') }))
    doc = addBlock(doc, 'id-2', newBlock('story', { yIn: 3, content: ref('a1') }))
    const content = { ...emptyContentMap(), articles: { a1: art('a1', 'First'), a2: art('a2', 'Second'), b: art('b', 'Third'), unused: art('unused', 'Nope') } }
    expect(placedArticles(doc, content).map((x) => [x.article.headline, x.page])).toEqual([['First', 1], ['Second', 1], ['Third', 2]])
  })

  it('leaves out a story block whose ref is not an article', () => {
    let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
    const ad: Ad = { id: 'ad1', publicationId: 'p', adKind: 'classified', headline: 'Buy now', body: 'Cheap', imagePhotoId: null, style: {} }
    doc = addBlock(doc, 'id-1', newBlock('story', { yIn: 1, content: { type: 'ref', contentType: 'ad', contentId: 'ad1' } }))
    doc = addBlock(doc, 'id-1', newBlock('story', { yIn: 2, content: { type: 'ref', contentType: 'article', contentId: 'a1' } }))
    const content = { ...emptyContentMap(), ads: { ad1: ad }, articles: { a1: art('a1', 'Real') } }
    expect(placedArticles(doc, content).map((x) => x.article.headline)).toEqual(['Real'])
  })
})
