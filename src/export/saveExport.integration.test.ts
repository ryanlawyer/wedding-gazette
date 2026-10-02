import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/data/prisma'
import { createPublication } from '@/data/publicationRepo'
import { createLocalStorage, type Storage } from '@/photos/storage'
import { EXPORTS_KEPT, saveExport } from './saveExport'

let root = ''
let store: Storage
let pubId = ''
const pdf = Buffer.from('%PDF-1.4 test')
const rows = (publicationId = pubId) => prisma.publicationSnapshot.findMany({ where: { publicationId }, orderBy: { createdAt: 'asc' } })
const exists = (key: string) => store.get(key).then(() => true, () => false)

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'gazette-exports-'))
  store = createLocalStorage(root)
  pubId = (await createPublication({ title: 'Export Prune' })).id
})
afterAll(async () => {
  await prisma.publication.deleteMany({ where: { id: pubId } })
  await rm(root, { recursive: true, force: true })
})

describe('saveExport', () => {
  it('keeps the 5 newest exports, rows and files, and deletes the older ones', async () => {
    const made: string[] = []
    for (let i = 0; i < EXPORTS_KEPT + 1; i++) made.push(await saveExport(pubId, { n: i }, pdf, store))
    const left = await rows()
    expect(left.map((r) => r.id)).toEqual(made.slice(1))
    expect(await exists(`${pubId}/exports/${made[0]}.pdf`)).toBe(false)
    for (const id of made.slice(1)) expect(await exists(`${pubId}/exports/${id}.pdf`)).toBe(true)
  })

  it('leaves no snapshot row when the PDF cannot be written', async () => {
    const before = (await rows()).length
    const broken: Storage = { ...store, put: () => Promise.reject(new Error('disk full')) }
    await expect(saveExport(pubId, {}, pdf, broken)).rejects.toThrow('disk full')
    expect(await rows()).toHaveLength(before)
  })

  it('still succeeds when deleting an old export fails', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const stubborn: Storage = { ...store, remove: () => Promise.reject(new Error('locked')) }
    const id = await saveExport(pubId, {}, pdf, stubborn)
    expect((await rows()).some((r) => r.id === id)).toBe(true)
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })
})
