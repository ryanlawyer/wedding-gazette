import { afterEach, describe, expect, it, vi } from 'vitest'
import { GeminiImageProvider } from './geminiProvider'
import { OpenAiImageProvider } from './openaiProvider'
import { ImageError } from './provider'
import { buildGeneratePrompt, buildStylizePrompt, ERA_IMAGE_STYLE } from './styles'

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

const b64 = (s: string): string => Buffer.from(s).toString('base64')

afterEach(() => vi.unstubAllGlobals())

describe('image prompts', () => {
  it('appends the paper era style and the black-ink/no-likeness guardrail', () => {
    const prompt = buildGeneratePrompt('illustration', 'a corner bakery', 'broadsheet-1920')
    expect(prompt).toContain('a corner bakery')
    expect(prompt).toContain(ERA_IMAGE_STYLE['broadsheet-1920'])
    expect(prompt.toLowerCase()).toContain('black ink on white')
    expect(prompt.toLowerCase()).toContain('no text')
    expect(prompt.toLowerCase()).toMatch(/real,? named person|realistic likeness/)
  })
  it('builds an editorial cartoon lead for the cartoon kind', () => {
    expect(buildGeneratePrompt('cartoon', 'the mayor trips', 'tabloid-1970').toLowerCase()).toContain('cartoon')
  })
  it('names the chosen style and the era style when stylizing', () => {
    const prompt = buildStylizePrompt('engraving', 'weekly-1950')
    expect(prompt.toLowerCase()).toContain('engraving')
    expect(prompt).toContain(ERA_IMAGE_STYLE['weekly-1950'])
    expect(prompt.toLowerCase()).toContain('black ink on white')
  })
})

describe('GeminiImageProvider', () => {
  it('posts the prompt to the model endpoint and returns the returned bytes', async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) =>
      jsonResponse({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: b64('PNGBYTES') } }] } }] }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await new GeminiImageProvider('secret-key', 'gemini-2.5-flash-image').generate({ prompt: 'draw a cat' })
    expect(result.data.toString()).toBe('PNGBYTES')
    expect(result.mime).toBe('image/png')

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toContain('generativelanguage.googleapis.com')
    expect(url).toContain('gemini-2.5-flash-image:generateContent')
    expect(init.headers).toMatchObject({ 'x-goog-api-key': 'secret-key' })
    expect(JSON.parse(init.body as string).contents[0].parts[0].text).toBe('draw a cat')
  })
  it('turns a rejected key into a plain message with no key or body echoed', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ error: { message: 'API key secret-key invalid' } }, 401)))
    const err = await new GeminiImageProvider('secret-key', 'm').generate({ prompt: 'x' }).catch((e) => e)
    expect(err).toBeInstanceOf(ImageError)
    expect(err.message).not.toContain('secret-key')
    expect(err.message).toMatch(/rejected/i)
  })
  it('names out-of-credit for HTTP 402 and carries the status on the error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ error: { message: 'secret-key' } }, 402)))
    const err = await new GeminiImageProvider('secret-key', 'm').generate({ prompt: 'x' }).catch((e) => e)
    expect(err.message).toMatch(/credit|quota/i)
    expect(err.message).not.toContain('secret-key')
    expect(err.status).toBe(402)
  })
  it('records the Gemini status as the code, and drops a body that is not a code', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ error: { code: 429, message: 'secret-key', status: 'RESOURCE_EXHAUSTED' } }, 429)))
    const err = await new GeminiImageProvider('secret-key', 'm').generate({ prompt: 'x' }).catch((e) => e)
    expect(err.code).toBe('RESOURCE_EXHAUSTED')
    vi.stubGlobal('fetch', vi.fn(async () => new Response('secret-key is not json', { status: 500 })))
    expect((await new GeminiImageProvider('secret-key', 'm').generate({ prompt: 'x' }).catch((e) => e)).code).toBeNull()
  })
  it('treats a reply with no image as a refusal', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ candidates: [{ content: { parts: [{ text: 'no' }] } }] })))
    await expect(new GeminiImageProvider('k', 'm').generate({ prompt: 'x' })).rejects.toBeInstanceOf(ImageError)
  })
})

describe('OpenAiImageProvider', () => {
  it('posts to the images endpoint and returns the decoded bytes', async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => jsonResponse({ data: [{ b64_json: b64('OPENAIPNG') }] }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await new OpenAiImageProvider('sk-test', 'gpt-image-1').generate({ prompt: 'draw a dog' })
    expect(result.data.toString()).toBe('OPENAIPNG')

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toContain('api.openai.com/v1/images/generations')
    expect(init.headers).toMatchObject({ authorization: 'Bearer sk-test' })
    expect(JSON.parse(init.body as string)).toMatchObject({ model: 'gpt-image-1', prompt: 'draw a dog' })
  })
  it('turns a provider error into a plain message', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ error: 'boom' }, 500)))
    await expect(new OpenAiImageProvider('sk-test', 'm').generate({ prompt: 'x' })).rejects.toBeInstanceOf(ImageError)
  })
  it('names out-of-credit for a 429 whose code or type says so, and records the code, without retrying', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ error: { message: 'sk-test', type: 'insufficient_quota', code: null } }, 429))
    vi.stubGlobal('fetch', fetchMock)
    const err = await new OpenAiImageProvider('sk-test', 'm').generate({ prompt: 'x' }).catch((e) => e)
    expect(err.message).toMatch(/credit|quota/i)
    expect(err.message).not.toContain('sk-test')
    expect(err.code).toBe('insufficient_quota')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
  it('retries a plain 429 once, then says busy with the code recorded', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ error: { message: 'sk-test', code: 'rate_limit_exceeded' } }), { status: 429, headers: { 'retry-after-ms': '1' } }))
    vi.stubGlobal('fetch', fetchMock)
    const err = await new OpenAiImageProvider('sk-test', 'm').generate({ prompt: 'x' }).catch((e) => e)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(err.message).toMatch(/busy/i)
    expect(err.code).toBe('rate_limit_exceeded')
  })
  it('succeeds when the retry does', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response('{"error":{"code":"rate_limit_exceeded"}}', { status: 429, headers: { 'retry-after-ms': '1' } }))
      .mockResolvedValueOnce(jsonResponse({ data: [{ b64_json: b64('AFTERRETRY') }] }))
    vi.stubGlobal('fetch', fetchMock)
    expect((await new OpenAiImageProvider('sk-test', 'm').generate({ prompt: 'x' })).data.toString()).toBe('AFTERRETRY')
  })
})
