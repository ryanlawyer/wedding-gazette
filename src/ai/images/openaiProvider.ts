import { codesFromBody, isOutOfCredit } from '@/lib/providerLog'
import { PROVIDER_BASE_URL } from '@/settings/providers'
import { httpImageError, ImageError, NO_IMAGE, type GenerateRequest, type ImageProvider, type ImageResult, type StylizeRequest } from './provider'

const BASE = PROVIDER_BASE_URL.openai
const SIZE = '1024x1024'
/** Wait before the one retry of a "slow down" 429: the reply's own hint, else this, never more than the cap. */
const RETRY_DEFAULT_MS = 1_000
const RETRY_CAP_MS = 4_000

/** First base64 image in an images reply, or a refusal when there is none. */
function firstImage(body: unknown): ImageResult {
  const b64 = (body as { data?: { b64_json?: string }[] } | null)?.data?.[0]?.b64_json
  if (typeof b64 === 'string' && b64) return { data: Buffer.from(b64, 'base64'), mime: 'image/png' }
  throw new ImageError(NO_IMAGE)
}

/** How long the reply asks us to wait (`retry-after-ms`, or `retry-after` in seconds), capped. */
function retryDelayMs(headers: Headers): number {
  const hint = (name: string, unitMs: number): number | null => {
    const raw = headers.get(name)
    const n = raw === null ? NaN : Number(raw)
    return Number.isFinite(n) ? n * unitMs : null
  }
  const asked = hint('retry-after-ms', 1) ?? hint('retry-after', 1_000) ?? RETRY_DEFAULT_MS
  return Math.min(Math.max(asked, 0), RETRY_CAP_MS)
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** OpenAI image models via the images REST endpoints. */
export class OpenAiImageProvider implements ImageProvider {
  constructor(private readonly apiKey: string, private readonly model: string) {}

  generate(req: GenerateRequest): Promise<ImageResult> {
    return this.post('/v1/images/generations', () => ({
      headers: { authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: this.model, prompt: req.prompt, n: 1, size: SIZE }),
    }))
  }

  stylize(req: StylizeRequest): Promise<ImageResult> {
    return this.post('/v1/images/edits', () => {
      const form = new FormData()
      form.append('model', this.model)
      form.append('prompt', req.prompt)
      form.append('size', SIZE)
      form.append('image', new Blob([new Uint8Array(req.image)], { type: req.imageMime }), 'source.png')
      return { headers: { authorization: `Bearer ${this.apiKey}` }, body: form }
    })
  }

  private async fetchOnce(path: string, init: RequestInit): Promise<Response> {
    try {
      return await fetch(`${BASE}${path}`, { method: 'POST', ...init })
    } catch {
      throw new ImageError('Could not reach the image AI. Check the connection.', 'network')
    }
  }

  /**
   * One request. A 429 that is not "out of credit" is retried exactly once after a short wait; anything
   * else that fails becomes a plain ImageError carrying only the status and the reply's machine code.
   */
  private async post(path: string, init: () => RequestInit): Promise<ImageResult> {
    let res = await this.fetchOnce(path, init())
    let codes = res.ok ? [] : codesFromBody(await res.json().catch(() => null), ['code', 'type'])
    if (res.status === 429 && !isOutOfCredit(429, codes)) {
      await sleep(retryDelayMs(res.headers))
      res = await this.fetchOnce(path, init())
      codes = res.ok ? [] : codesFromBody(await res.json().catch(() => null), ['code', 'type'])
    }
    if (!res.ok) throw httpImageError(res.status, codes)
    return firstImage(await res.json().catch(() => null))
  }
}
