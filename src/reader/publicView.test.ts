import { describe, expect, it } from 'vitest'
import { emptyContentMap, type Article, type Photo } from '@/domain/content'
import { addBlock, createDoc, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import type { PublicationDoc } from '@/domain/types'
import { placedPhotoIds, publicView } from './publicView'

const art = (id: string): Article => ({
  id, publicationId: 'p', sectionKind: 'profile', headline: id, deck: '', byline: '', dateline: '', body: 'b', pullQuote: null, status: 'draft',
  aiTranscript: [{ role: 'user', kind: 'answers', text: 'secret', at: 'now' }],
})
const photo = (id: string): Photo => ({ id, publicationId: 'p', originalKey: `p/${id}/original.jpg`, mime: 'image/jpeg', widthPx: 1, heightPx: 1, caption: '', credit: '', variants: {}, treatment: 'halftone' })

describe('publicView', () => {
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
    expect(placedPhotoIds(doc)).toEqual(new Set(['ph1']))
  })
})
