import { describe, expect, it } from 'vitest'
import { addBlock, newBlock, removePage, renamePage, updateBlock } from '@/domain/doc'
import { prisma } from './prisma'
import { createPublication, getDoc, getPublishedAt, getReaderDocBySlug, listPublications, saveDoc, setPublished } from './publicationRepo'

describe('publicationRepo (needs DATABASE_URL + running db)', () => {
  it('creates, saves a mutated doc, and reads it back identically', async () => {
    const created = await createPublication({ title: 'Integration Paper' })
    expect(created.pages).toHaveLength(4)
    expect(created.slug).toMatch(/^integration-paper-[a-z0-9]{6}$/)

    let doc = addBlock(created, created.pages[0].id, newBlock('story', { content: { type: 'text', text: 'Body' } }))
    doc = addBlock(doc, created.pages[0].id, newBlock('headline'))
    doc = updateBlock(doc, doc.pages[0].blocks[0].id, { xIn: -0.25, rotationDeg: 3 })
    doc = removePage(doc, doc.pages[3].id)
    await saveDoc(doc)
    expect(await getDoc(doc.id)).toEqual(doc)

    const withoutHeadline = { ...doc, pages: doc.pages.map((p, i) => (i === 0 ? { ...p, blocks: p.blocks.slice(0, 1) } : p)) }
    await saveDoc(withoutHeadline)
    expect(await getDoc(doc.id)).toEqual(withoutHeadline)

    const list = await listPublications()
    expect(list.some((p) => p.id === doc.id)).toBe(true)

    await prisma.publication.delete({ where: { id: doc.id } })
  })
  it('saves and loads a page name, and clears it again', async () => {
    const created = await createPublication({ title: 'Named Pages Paper' })
    expect(created.pages[0].name).toBeUndefined()
    const named = renamePage(created, created.pages[0].id, 'Front')
    await saveDoc(named)
    expect((await getDoc(created.id))?.pages.map((p) => p.name)).toEqual(['Front', undefined, undefined, undefined])
    await saveDoc(renamePage(named, created.pages[0].id, ''))
    expect((await getDoc(created.id))?.pages[0].name).toBeUndefined()
    await prisma.publication.delete({ where: { id: created.id } })
  })
  it('starts private, publishes and unpublishes, and keeps the state across a doc save', async () => {
    const created = await createPublication({ title: 'Publish Paper' })
    expect(await getPublishedAt(created.id)).toBeNull()
    const at = await setPublished(created.id, true)
    expect(at).toBeInstanceOf(Date)
    expect(await getPublishedAt(created.id)).toEqual(at)
    await saveDoc(renamePage(created, created.pages[0].id, 'Front'))
    expect(await getPublishedAt(created.id)).toEqual(at)
    expect((await getReaderDocBySlug(created.slug))?.publishedAt).toEqual(at)
    expect(await setPublished(created.id, false)).toBeNull()
    expect(await getPublishedAt(created.id)).toBeNull()
    await prisma.publication.delete({ where: { id: created.id } })
  })
  it('returns null for an unknown id', async () => {
    expect(await getDoc('does-not-exist')).toBeNull()
    expect(await getPublishedAt('does-not-exist')).toBeUndefined()
    expect(await setPublished('does-not-exist', true)).toBeUndefined()
    expect(await getReaderDocBySlug('does-not-exist')).toBeNull()
  })
  it('rejects a blank title', async () => {
    await expect(createPublication({ title: '   ' })).rejects.toThrow('Title is required')
  })
})
