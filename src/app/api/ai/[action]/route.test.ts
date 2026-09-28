// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

// No writing connection in these unit tests, so getProvider falls through to the env fallback (no DB needed).
vi.mock('@/settings/settingsRepo', () => ({ getWritingConnection: vi.fn(async () => null) }))

import { POST } from './route'

const call = (action: string, body: unknown) =>
  POST(new Request(`http://x/api/ai/${action}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), { params: Promise.resolve({ action }) })

afterEach(() => vi.unstubAllEnvs())

describe('POST /api/ai/[action]', () => {
  it('drafts with the configured provider', async () => {
    vi.stubEnv('AI_PROVIDER', 'fake')
    const res = await call('draft', { sectionKind: 'profile', brief: { couple: 'Ryan and Nicole' } })
    expect(res.status).toBe(200)
    expect(((await res.json()) as { data: { headline: string } }).data.headline).toContain('Ryan and Nicole')
  })
  it('rejects bad input and unknown actions', async () => {
    vi.stubEnv('AI_PROVIDER', 'fake')
    expect((await call('draft', { sectionKind: 'gossip' })).status).toBe(400)
    expect((await call('summon', {})).status).toBe(404)
  })
  it('says AI is not configured when there is no key', async () => {
    vi.stubEnv('AI_PROVIDER', '')
    vi.stubEnv('ANTHROPIC_API_KEY', '')
    const res = await call('draft', { sectionKind: 'profile' })
    expect(res.status).toBe(503)
  })
})
