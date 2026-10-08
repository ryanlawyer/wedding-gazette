// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/data/publicationRepo', () => ({ getRevision: vi.fn() }))

import { getRevision } from '@/data/publicationRepo'
import { GET } from './route'

const call = (id: string) => GET(new Request(`http://x/api/publications/${id}/revision`), { params: Promise.resolve({ id }) })

afterEach(() => vi.clearAllMocks())

describe('GET /api/publications/[id]/revision', () => {
  it('returns the saved revision', async () => {
    vi.mocked(getRevision).mockResolvedValue(7)
    const res = await call('p1')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ success: true, data: { revision: 7 }, error: null })
    expect(getRevision).toHaveBeenCalledWith('p1')
  })
  it('returns 404 for an unknown paper', async () => {
    vi.mocked(getRevision).mockResolvedValue(null)
    expect((await call('nope')).status).toBe(404)
  })
})
