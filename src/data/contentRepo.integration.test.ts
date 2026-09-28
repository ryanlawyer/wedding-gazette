import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createContent, createPhotoRecord, deleteContent, listContent, updateContent } from './contentRepo'
import { prisma } from './prisma'
import { createPublication } from './publicationRepo'

let pubA = ''
let pubB = ''

beforeAll(async () => {
  pubA = (await createPublication({ title: 'Content A' })).id
  pubB = (await createPublication({ title: 'Content B' })).id
})
afterAll(async () => { await prisma.publication.deleteMany({ where: { id: { in: [pubA, pubB] } } }) })

describe('contentRepo', () => {
  it('creates each content type with defaults and lists them in a ContentMap', async () => {
    const article = await createContent(pubA, 'article', { sectionKind: 'front-page-lead', headline: 'Local Man Proposes' })
    const ad = await createContent(pubA, 'ad', { adKind: 'display', headline: 'The Corner Bar' })
    const extra = await createContent(pubA, 'extra', { extraKind: 'weather', data: { forecast: 'Happy tears' } })
    const crossword = await createContent(pubA, 'crossword', { size: 13, words: [{ answer: 'NICOLE', hint: 'the bride' }] })
    const photo = await createPhotoRecord(pubA, { originalKey: `${pubA}/p/original.jpg`, mime: 'image/jpeg', widthPx: 4000, heightPx: 3000 })

    expect(article).toMatchObject({ publicationId: pubA, body: '', status: 'draft', aiTranscript: [] })
    expect(photo).toMatchObject({ treatment: 'halftone', caption: '', variants: {} })

    const map = await listContent(pubA)
    expect(map.articles[article.id].headline).toBe('Local Man Proposes')
    expect(map.ads[ad.id].adKind).toBe('display')
    expect(map.extras[extra.id].data).toEqual({ forecast: 'Happy tears' })
    expect(map.crosswords[crossword.id].words[0].answer).toBe('NICOLE')
    expect(map.photos[photo.id].widthPx).toBe(4000)
    expect(await listContent(pubB)).toEqual({ articles: {}, ads: {}, photos: {}, crosswords: {}, extras: {} })
  })

  it('saves a generated photo with its source and prompt and reads it back', async () => {
    const photo = await createPhotoRecord(pubA, {
      originalKey: `${pubA}/gen/original.png`, mime: 'image/png', widthPx: 1024, heightPx: 1024,
      source: 'generated', prompt: 'a corner bakery storefront', credit: 'Illustration',
    })
    expect(photo).toMatchObject({ source: 'generated', prompt: 'a corner bakery storefront', credit: 'Illustration', treatment: 'halftone' })

    const map = await listContent(pubA)
    expect(map.photos[photo.id]).toMatchObject({ source: 'generated', prompt: 'a corner bakery storefront', sourcePhotoId: null })
  })

  it('defaults an uploaded photo to source "upload"', async () => {
    const photo = await createPhotoRecord(pubA, { originalKey: `${pubA}/up/original.jpg`, mime: 'image/jpeg', widthPx: 100, heightPx: 100 })
    expect(photo).toMatchObject({ source: 'upload', prompt: null, sourcePhotoId: null })
  })

  it('updates and deletes only within the owning paper', async () => {
    const article = await createContent(pubA, 'article', { sectionKind: 'profile' })
    expect(await updateContent(pubB, 'article', article.id, { headline: 'Hijacked' })).toBeNull()
    expect(await deleteContent(pubB, 'article', article.id)).toBe(false)

    const updated = await updateContent(pubA, 'article', article.id, { headline: 'Meet the Best Man', status: 'final' })
    expect(updated).toMatchObject({ headline: 'Meet the Best Man', status: 'final', sectionKind: 'profile' })
    expect(await deleteContent(pubA, 'article', article.id)).toBe(true)
    expect((await listContent(pubA)).articles[article.id]).toBeUndefined()
    expect(await updateContent(pubA, 'article', 'missing', { headline: 'x' })).toBeNull()
  })

  it('validates input and patches at the repository boundary', async () => {
    await expect(createContent(pubA, 'article', { sectionKind: 'gossip' })).rejects.toThrow()
    const ad = await createContent(pubA, 'ad', { adKind: 'classified' })
    await expect(updateContent(pubA, 'ad', ad.id, { publicationId: pubB })).rejects.toThrow()
  })
})
