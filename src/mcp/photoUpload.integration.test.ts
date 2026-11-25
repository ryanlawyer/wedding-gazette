import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { SignJWT } from 'jose'
import sharp from 'sharp'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/data/prisma'
import { createPublication } from '@/data/publicationRepo'
import { handlePhotoUpload, issueUploadToken, UPLOAD_TOKEN_TTL_SECONDS } from './photoUpload'
import { baseEnv, getAccessToken, ORIGIN } from './testSupport'
import { callTool } from './toolTestSupport'

const fake = vi.hoisted(() => ({ env: {} as Record<string, unknown> }))
vi.mock('@/config/env', () => ({ env: () => fake.env }))

let token = ''
let paperId = ''
let storageDir = ''
let jpeg: Buffer
const tool = (name: string, args: Record<string, unknown> = {}) => callTool(token, name, args)

/** What the shell's curl sends: a multipart POST with the token in the Authorization header. */
function upload(uploadToken: string | null, file: Blob, name = 'photo.jpg'): Promise<Response> {
  const form = new FormData()
  form.append('file', file, name)
  const headers: Record<string, string> = uploadToken ? { authorization: `Bearer ${uploadToken}` } : {}
  return handlePhotoUpload(new Request(`${ORIGIN}/api/mcp/photo-upload`, { method: 'POST', headers, body: form }))
}
const jpegBlob = () => new Blob([new Uint8Array(jpeg)], { type: 'image/jpeg' })
const newUpload = async (args: Record<string, unknown> = {}) => (await tool('create_photo_upload', { paperId, ...args })).json()

beforeAll(async () => {
  storageDir = await mkdtemp(join(tmpdir(), 'gazette-upload-'))
  process.env.STORAGE_DIR = storageDir
  fake.env = { ...baseEnv }
  token = await getAccessToken('198.51.100.31')
  paperId = (await createPublication({ title: 'Upload Paper' })).id
  jpeg = await sharp({ create: { width: 1200, height: 800, channels: 3, background: '#777777' } }).jpeg().toBuffer()
})

afterAll(async () => {
  await prisma.publication.deleteMany({ where: { id: paperId } })
  await rm(storageDir, { recursive: true, force: true })
})

describe('create_photo_upload and the one-time upload route', () => {
  it('returns a link and curl command, and a valid token stores a photo that get_content lists', async () => {
    const link = await newUpload({ caption: 'First dance' })
    expect(link.uploadUrl).toBe(`${ORIGIN}/api/mcp/photo-upload`)
    expect(link.curl).toContain(`Bearer ${link.token}`)
    expect(link.curl).toContain('file=@PATH_TO_FILE')

    const res = await upload(link.token, jpegBlob())
    expect(res.status).toBe(201)
    const photo = (await res.json()).data
    expect(photo).toMatchObject({ caption: 'First dance', widthPx: 1200, heightPx: 800, treatment: 'halftone' })

    const listed = (await tool('get_content', { paperId, type: 'photo' })).json()
    expect(listed.photos.map((p: { id: string }) => p.id)).toContain(photo.id)
  })

  it('refuses a used token, an expired token, and no token', async () => {
    const link = await newUpload()
    expect((await upload(link.token, jpegBlob())).status).toBe(201)
    const again = await upload(link.token, jpegBlob())
    expect(again.status).toBe(401)
    expect((await again.json()).error).toMatch(/already used/)

    const old = await issueUploadToken(baseEnv.MCP_TOKEN_SECRET, paperId, undefined, Date.now() - (UPLOAD_TOKEN_TTL_SECONDS + 5) * 1000)
    expect((await upload(old.token, jpegBlob())).status).toBe(401)
    expect((await upload(null, jpegBlob())).status).toBe(401)
    expect((await upload(token, jpegBlob())).status).toBe(401) // a connector access token is not an upload token
  })

  it('refuses a token issued before a server restart (another boot id)', async () => {
    const iat = Math.floor(Date.now() / 1000)
    const stale = await new SignJWT({ use: 'photo-upload', pid: paperId, bid: 'an-earlier-process' })
      .setProtectedHeader({ alg: 'HS256' }).setJti('stale-1').setAudience('gazette:photo-upload')
      .setIssuedAt(iat).setExpirationTime(iat + 60).sign(new TextEncoder().encode(baseEnv.MCP_TOKEN_SECRET))
    expect((await upload(stale, jpegBlob())).status).toBe(401)
  })

  it('refuses a file that is not an image', async () => {
    const text = await upload((await newUpload()).token, new Blob(['hello'], { type: 'text/plain' }), 'notes.txt')
    expect(text.status).toBe(400)
    const fakePng = await upload((await newUpload()).token, new Blob(['not really a png'], { type: 'image/png' }), 'fake.png')
    expect(fakePng.status).toBe(400)
    expect((await fakePng.json()).error).toMatch(/readable image/)
  })

  it('refuses to make a link for an unknown paper', async () => {
    expect((await tool('create_photo_upload', { paperId: 'no-such-paper' })).isError).toBe(true)
  })
})

describe('update_photo_caption treatment', () => {
  it('sets the photo treatment and refuses an unknown one', async () => {
    const res = await upload((await newUpload()).token, jpegBlob())
    const photoId = (await res.json()).data.id
    const updated = (await tool('update_photo_caption', { paperId, photoId, treatment: 'grayscale' })).json().photo
    expect(updated.treatment).toBe('grayscale')
    expect((await tool('update_photo_caption', { paperId, photoId, treatment: 'sepia' })).isError).toBe(true)
  })
})
