// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/data/publicationRepo', () => ({ getDoc: vi.fn() }))
vi.mock('@/data/contentRepo', () => ({ getContentItem: vi.fn() }))

import { getContentItem } from '@/data/contentRepo'
import { getDoc } from '@/data/publicationRepo'
import { POST } from './route'

const doc = { theme: { preset: 'tabloid-1970' } }
const photo = (source: string) => ({ id: 'ph1', publicationId: 'p1', source, variants: {}, originalKey: 'k', mime: 'image/jpeg' })
const call = (body: unknown) =>
  POST(new Request('http://x/api/images/stylize', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }))

afterEach(() => vi.clearAllMocks())

describe('POST /api/images/stylize', () => {
  it('refuses to restyle a photo that was not an upload', async () => {
    vi.mocked(getDoc).mockResolvedValue(doc as never)
    vi.mocked(getContentItem).mockResolvedValue(photo('generated') as never)
    const res = await call({ publicationId: 'p1', photoId: 'ph1', style: 'sketch' })
    expect(res.status).toBe(400)
    expect(((await res.json()) as { error: string }).error).toMatch(/uploaded/i)
  })
  it('404s a photo that is not part of the paper', async () => {
    vi.mocked(getDoc).mockResolvedValue(doc as never)
    vi.mocked(getContentItem).mockResolvedValue(null)
    expect((await call({ publicationId: 'p1', photoId: 'nope', style: 'sketch' })).status).toBe(404)
  })
  it('rejects an unknown style', async () => {
    expect((await call({ publicationId: 'p1', photoId: 'ph1', style: 'watercolor' })).status).toBe(400)
  })
})
