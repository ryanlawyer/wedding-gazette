// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearModelCache, filterModels, listModels } from './models'

const geminiBody = {
  models: [
    { name: 'models/gemini-2.5-pro', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-2.5-flash-image', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/imagen-4.0-generate', supportedGenerationMethods: ['predict'] },
    { name: 'models/text-embedding-004', supportedGenerationMethods: ['embedContent'] },
  ],
}

describe('filterModels', () => {
  it('keeps chat models for text and image models for image (Gemini)', () => {
    const raw = geminiBody.models.map((m) => ({ id: m.name.replace(/^models\//, ''), methods: m.supportedGenerationMethods }))
    expect(filterModels('gemini', 'text', raw)).toEqual(['gemini-2.5-pro'])
    expect(filterModels('gemini', 'image', raw)).toEqual(['gemini-2.5-flash-image', 'imagen-4.0-generate'])
  })
})

describe('listModels', () => {
  beforeEach(() => clearModelCache())
  afterEach(() => vi.restoreAllMocks())

  it('fetches, filters, and never puts the key in the URL', async () => {
    const fetchMock = vi.fn(async (_url: string | URL, _init?: RequestInit) => new Response(JSON.stringify(geminiBody), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const models = await listModels('gemini', 'text', 'secret-key-9999')
    expect(models).toEqual(['gemini-2.5-pro'])

    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).not.toContain('secret-key-9999')
    expect(init?.headers).toMatchObject({ 'x-goog-api-key': 'secret-key-9999' })
  })

  it('turns a rejected key into a plain ProviderError', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 401 })))
    await expect(listModels('openai', 'text', 'bad')).rejects.toThrow(/rejected/i)
  })

  it('bypasses the cache when useCache is false, so a bad key cannot ride a stale hit', async () => {
    const good = vi.fn(async () => new Response(JSON.stringify(geminiBody), { status: 200 }))
    vi.stubGlobal('fetch', good)
    await listModels('gemini', 'text', 'good-key') // caches
    good.mockResolvedValueOnce(new Response('{}', { status: 401 }))
    await expect(listModels('gemini', 'text', 'bad-key', { useCache: false })).rejects.toThrow(/rejected/i)
    expect(good).toHaveBeenCalledTimes(2)
  })

  it('caches per key, so a second key does not reuse the first key result', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(geminiBody), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    await listModels('gemini', 'text', 'key-A')
    await listModels('gemini', 'text', 'key-A') // cache hit, no fetch
    await listModels('gemini', 'text', 'key-B') // different key, must fetch
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
