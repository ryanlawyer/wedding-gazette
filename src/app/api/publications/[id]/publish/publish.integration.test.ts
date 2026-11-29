import { afterAll, describe, expect, it } from 'vitest'
import { prisma } from '@/data/prisma'
import { createPublication } from '@/data/publicationRepo'
import { GET, PUT } from './route'

const created: string[] = []
afterAll(async () => { await prisma.publication.deleteMany({ where: { id: { in: created } } }) })

const ctx = (id: string) => ({ params: Promise.resolve({ id }) })
const put = (id: string, body: unknown) =>
  PUT(new Request(`http://x/api/publications/${id}/publish`, {
    method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  }), ctx(id))
type Body = { success: boolean; data: { publishedAt: string | null } | null }

describe('publish API (needs DATABASE_URL + running db)', () => {
  it('reads the state, publishes, and unpublishes', async () => {
    const doc = await createPublication({ title: 'Publish Route Paper' })
    created.push(doc.id)
    const first = (await (await GET(new Request('http://x'), ctx(doc.id))).json()) as Body
    expect(first.data).toEqual({ publishedAt: null })

    const on = await put(doc.id, { published: true })
    expect(on.status).toBe(200)
    const onBody = (await on.json()) as Body
    expect(Number.isNaN(Date.parse(onBody.data!.publishedAt!))).toBe(false)

    const off = (await (await put(doc.id, { published: false })).json()) as Body
    expect(off.data).toEqual({ publishedAt: null })
  })

  it('rejects a bad body with 400 and an unknown id with 404', async () => {
    const doc = await createPublication({ title: 'Publish Route Bad' })
    created.push(doc.id)
    expect((await put(doc.id, { published: 'yes' })).status).toBe(400)
    expect((await put(doc.id, {})).status).toBe(400)
    const notJson = await PUT(new Request('http://x', { method: 'PUT', body: 'nope' }), ctx(doc.id))
    expect(notJson.status).toBe(400)
    expect((await put('missing-id', { published: true })).status).toBe(404)
    expect((await GET(new Request('http://x'), ctx('missing-id'))).status).toBe(404)
  })
})
