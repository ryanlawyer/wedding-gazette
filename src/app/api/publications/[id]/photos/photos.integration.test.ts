import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { prisma } from '@/data/prisma'
import { createPublication } from '@/data/publicationRepo'
import type { Photo } from '@/domain/content'

const dir = mkdtempSync(join(tmpdir(), 'gazette-upload-'))
process.env.STORAGE_DIR = dir
let pub = ''
beforeAll(async () => { pub = (await createPublication({ title: 'Photo API' })).id })
afterAll(async () => {
  await prisma.publication.delete({ where: { id: pub } })
  rmSync(dir, { recursive: true, force: true })
})

const upload = async (file: Blob, name = 'couple.jpg') => {
  const { POST } = await import('./route')
  const form = new FormData()
  form.append('file', file, name)
  return POST(new Request('http://x', { method: 'POST', body: form }), { params: Promise.resolve({ id: pub }) })
}

describe('photo upload', () => {
  it('uploads a JPEG, records it, and serves its variants', async () => {
    const jpg = await sharp({ create: { width: 1800, height: 1200, channels: 3, background: '#777777' } }).jpeg().toBuffer()
    const res = await upload(new Blob([new Uint8Array(jpg)], { type: 'image/jpeg' }))
    expect(res.status).toBe(201)
    const photo = ((await res.json()) as { data: Photo }).data
    expect(photo).toMatchObject({ widthPx: 1800, heightPx: 1200, treatment: 'halftone' })

    const { GET } = await import('./[photoId]/[variant]/route')
    const file = await GET(new Request('http://x'), { params: Promise.resolve({ id: pub, photoId: photo.id, variant: 'thumb' }) })
    expect(file.status).toBe(200)
    expect(file.headers.get('content-type')).toBe('image/jpeg')
    const other = await GET(new Request('http://x'), { params: Promise.resolve({ id: 'someone-else', photoId: photo.id, variant: 'thumb' }) })
    expect(other.status).toBe(404)
  })
  it('refuses non-images with a clear message', async () => {
    const res = await upload(new Blob(['hello'], { type: 'text/plain' }), 'notes.txt')
    expect(res.status).toBe(400)
  })
})
