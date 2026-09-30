// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

// No writing connection in these unit tests, so getProvider falls through to the env fallback (no DB needed).
vi.mock('@/settings/settingsRepo', () => ({ getWritingConnection: vi.fn(async () => null) }))

import { WritingError } from '@/ai/provider'
import { POST } from './route'

const call = (action: string, body: unknown) =>
  POST(new Request(`http://x/api/ai/${action}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), { params: Promise.resolve({ action }) })

afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks() })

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
  it('logs one safe line for a provider failure, but keeps the full error for any other', async () => {
    vi.stubEnv('AI_PROVIDER', 'fake')
    const fake = (await import('@/ai/fakeProvider')).fakeProvider
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(fake, 'draft').mockRejectedValueOnce(new WritingError('The AI account is out of credit or quota.', 429, 'insufficient_quota'))
    const res = await call('draft', { sectionKind: 'profile' })
    expect(res.status).toBe(502)
    expect(log).toHaveBeenCalledTimes(1)
    expect(log).toHaveBeenCalledWith('[provider-failure] failed', '{"route":"ai/draft","status":429,"code":"insufficient_quota"}')

    log.mockClear()
    const bug = new TypeError('a real bug')
    vi.spyOn(fake, 'draft').mockRejectedValueOnce(bug)
    expect((await call('draft', { sectionKind: 'profile' })).status).toBe(500)
    expect(log).toHaveBeenCalledWith('AI draft failed', bug)
  })
})
