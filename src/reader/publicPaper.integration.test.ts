import { afterAll, describe, expect, it } from 'vitest'
import { prisma } from '@/data/prisma'
import { createPublication, setPublished } from '@/data/publicationRepo'
import { findPublishedDoc } from './publicPaper'

const created: string[] = []
afterAll(async () => { await prisma.publication.deleteMany({ where: { id: { in: created } } }) })

describe('findPublishedDoc (needs DATABASE_URL + running db)', () => {
  it('hides a private paper and returns a published one', async () => {
    const doc = await createPublication({ title: 'Reader Gate Paper' })
    created.push(doc.id)
    expect(await findPublishedDoc(doc.slug)).toBeNull()
    await setPublished(doc.id, true)
    expect((await findPublishedDoc(doc.slug))?.id).toBe(doc.id)
    await setPublished(doc.id, false)
    expect(await findPublishedDoc(doc.slug)).toBeNull()
  })

  it('hides a paper whose publish time is still in the future', async () => {
    const doc = await createPublication({ title: 'Embargo Paper' })
    created.push(doc.id)
    await prisma.publication.update({ where: { id: doc.id }, data: { publishedAt: new Date(Date.now() + 86_400_000) } })
    expect(await findPublishedDoc(doc.slug)).toBeNull()
  })

  it('returns null for an unknown slug', async () => {
    expect(await findPublishedDoc('no-such-paper')).toBeNull()
  })
})
