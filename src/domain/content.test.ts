import { describe, expect, it } from 'vitest'
import { newBlock } from './doc'
import { emptyContentMap, resolveRef, type Article } from './content'
import { articleCreateSchema, articlePatchSchema, crosswordCreateSchema, crosswordPatchSchema, photoPatchSchema } from './contentSchema'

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
  it('accepts grids up to 21 and answers as long as the biggest grid', () => {
    for (const size of [11, 13, 15, 17, 19, 21]) expect(crosswordCreateSchema.safeParse({ size }).success).toBe(true)
    for (const size of [16, 22, 23]) expect(crosswordCreateSchema.safeParse({ size }).success).toBe(false)
    for (const n of [2, 16, 21]) {
      expect(crosswordCreateSchema.safeParse({ size: 21, words: [{ answer: 'A'.repeat(n), hint: '' }] }).success).toBe(true)
    }
    expect(crosswordCreateSchema.safeParse({ size: 21, words: [{ answer: 'A'.repeat(22), hint: '' }] }).success).toBe(false)
    expect(crosswordCreateSchema.safeParse({ size: 21, words: [{ answer: 'A', hint: '' }] }).success).toBe(false)
    const grid = Array.from({ length: 21 }, () => Array<string | null>(21).fill(null))
    expect(crosswordPatchSchema.safeParse({ size: 21, grid }).success).toBe(true)
    expect(crosswordPatchSchema.safeParse({ grid: [...grid, grid[0]] }).success).toBe(false)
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
