// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/settings/settingsRepo', () => ({ getConnectionRow: vi.fn() }))
vi.mock('@/settings/crypto', () => ({ decryptKey: vi.fn(() => 'sk-secret-leaked') }))
vi.mock('@/settings/providerClient', () => ({ providerLimiter: { hit: () => ({ allowed: true }) }, testConnection: vi.fn() }))

import { decryptKey } from '@/settings/crypto'
import { testConnection } from '@/settings/providerClient'
import { getConnectionRow } from '@/settings/settingsRepo'
import { POST } from './route'

const call = () =>
  POST(new Request('http://x/api/settings/test', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ connectionId: 'c1' }) }))

afterEach(() => vi.restoreAllMocks())

describe('POST /api/settings/test', () => {
  it('logs one line with provider, capability, model and status for a failed test, and no key', async () => {
    vi.mocked(getConnectionRow).mockResolvedValue({ provider: 'gemini', capabilities: ['image'], model: 'gemini-3-pro-image', keyCiphertext: 'x' } as never)
    vi.mocked(testConnection).mockResolvedValue({ ok: false, error: 'The image AI returned an error (HTTP 404).', status: 404, code: 'RESOURCE_EXHAUSTED' })
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await call()
    expect(res.status).toBe(502)
    expect(((await res.json()) as { error: string }).error).toContain('HTTP 404')
    expect(log).toHaveBeenCalledTimes(1)
    const line = log.mock.calls[0].join(' ')
    expect(line).toContain('"provider":"gemini"')
    expect(line).toContain('"capability":"image"')
    expect(line).toContain('"model":"gemini-3-pro-image"')
    expect(line).toContain('"status":404')
    expect(line).toContain('"code":"RESOURCE_EXHAUSTED"')
    expect(line).not.toContain('sk-secret-leaked')
  })

  it('redacts a model field that holds the key', async () => {
    vi.mocked(getConnectionRow).mockResolvedValue({ provider: 'openai', capabilities: ['text'], model: 'sk-secret-leaked', keyCiphertext: 'x' } as never)
    vi.mocked(testConnection).mockResolvedValue({ ok: false, error: 'The AI key was rejected. Check the key in Settings.', status: 401, code: null })
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    await call()
    expect(log.mock.calls[0].join(' ')).not.toContain('sk-secret-leaked')
  })

  it('logs a failed decrypt without the model', async () => {
    vi.mocked(getConnectionRow).mockResolvedValue({ provider: 'openai', capabilities: ['text'], model: 'sk-secret-leaked', keyCiphertext: 'x' } as never)
    vi.mocked(decryptKey).mockImplementationOnce(() => { throw new Error('bad') })
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect((await call()).status).toBe(400)
    expect(log).toHaveBeenCalledTimes(1)
    expect(log.mock.calls[0].join(' ')).not.toContain('sk-secret-leaked')
  })

  it('logs nothing when the test passes', async () => {
    vi.mocked(getConnectionRow).mockResolvedValue({ provider: 'openai', capabilities: ['text'], model: 'm', keyCiphertext: 'x' } as never)
    vi.mocked(testConnection).mockResolvedValue({ ok: true })
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect((await call()).status).toBe(200)
    expect(log).not.toHaveBeenCalled()
  })
})
