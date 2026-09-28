import { describe, expect, it } from 'vitest'
import { newBlock } from './doc'
import { emptyContentMap, resolveRef, type Article } from './content'
import { articleCreateSchema, articlePatchSchema, crosswordCreateSchema, photoPatchSchema } from './contentSchema'

const article: Article = {
  id: 'a1', publicationId: 'p1', sectionKind: 'front-page-lead', headline: 'H', deck: '', byline: '', dateline: '',
  body: 'Body', pullQuote: null, status: 'draft', aiTranscript: [],
}

describe('content map', () => {
  it('starts empty for every collection', () => {
    expect(emptyContentMap()).toEqual({ articles: {}, ads: {}, photos: {}, crosswords: {}, extras: {} })
  })
  it('resolves a block ref to its content and ignores missing or non-ref content', () => {
    const content = { ...emptyContentMap(), articles: { a1: article } }
    expect(resolveRef(content, newBlock('story', { content: { type: 'ref', contentType: 'article', contentId: 'a1' } }))).toBe(article)
    expect(resolveRef(content, newBlock('story', { content: { type: 'ref', contentType: 'article', contentId: 'gone' } }))).toBeUndefined()
    expect(resolveRef(content, newBlock('story', { content: { type: 'text', text: 'x' } }))).toBeUndefined()
  })
})

describe('content schemas', () => {
  it('fills article defaults and rejects unknown section kinds', () => {
    expect(articleCreateSchema.parse({ sectionKind: 'profile' })).toMatchObject({ headline: '', body: '', status: 'draft', pullQuote: null })
    expect(articleCreateSchema.safeParse({ sectionKind: 'gossip' }).success).toBe(false)
  })
  it('patches are partial but strict about types and unknown keys', () => {
    expect(articlePatchSchema.parse({ headline: 'New' })).toEqual({ headline: 'New' })
    expect(articlePatchSchema.safeParse({ publicationId: 'other' }).success).toBe(false)
    expect(articlePatchSchema.safeParse({ body: 'x'.repeat(40_001) }).success).toBe(false)
  })
  it('bounds crossword size and word count', () => {
    expect(crosswordCreateSchema.safeParse({ size: 13, words: [{ answer: 'NICOLE', hint: 'the bride' }] }).success).toBe(true)
    expect(crosswordCreateSchema.safeParse({ size: 14, words: [] }).success).toBe(false)
    expect(crosswordCreateSchema.safeParse({ size: 13, words: Array.from({ length: 31 }, () => ({ answer: 'AB', hint: '' })) }).success).toBe(false)
  })
  it('only lets caption, credit, and treatment of a photo be patched', () => {
    expect(photoPatchSchema.parse({ caption: 'At the lake', treatment: 'grayscale' })).toEqual({ caption: 'At the lake', treatment: 'grayscale' })
    expect(photoPatchSchema.safeParse({ originalKey: '../../etc/passwd' }).success).toBe(false)
  })
})

describe('withContent / withoutContent', () => {
  it('insert and remove without mutating the original map', async () => {
    const { withContent, withoutContent } = await import('./content')
    const base = emptyContentMap()
    const added = withContent(base, 'article', article)
    expect(base.articles).toEqual({})
    expect(added.articles.a1).toBe(article)
    const removed = withoutContent(added, 'article', 'a1')
    expect(removed.articles).toEqual({})
    expect(added.articles.a1).toBe(article)
  })
})
