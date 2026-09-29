import { PROVIDER_BASE_URL } from '@/settings/providers'
import { httpImageError, ImageError, NO_IMAGE, type GenerateRequest, type ImageProvider, type ImageResult, type StylizeRequest } from './provider'

const BASE = PROVIDER_BASE_URL.openai
const SIZE = '1024x1024'

/** First base64 image in an images reply, or a refusal when there is none. */
function firstImage(body: unknown): ImageResult {
  const b64 = (body as { data?: { b64_json?: string }[] } | null)?.data?.[0]?.b64_json
  if (typeof b64 === 'string' && b64) return { data: Buffer.from(b64, 'base64'), mime: 'image/png' }
  throw new ImageError(NO_IMAGE)
}

/** OpenAI image models via the images REST endpoints. */
export class OpenAiImageProvider implements ImageProvider {
  constructor(private readonly apiKey: string, private readonly model: string) {}

  async generate(req: GenerateRequest): Promise<ImageResult> {
    let res: Response
    try {
      res = await fetch(`${BASE}/v1/images/generations`, {
        method: 'POST',
        headers: { authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ model: this.model, prompt: req.prompt, n: 1, size: SIZE }),
      })
    } catch {
      throw new ImageError('Could not reach the image AI. Check the connection.', 'network')
    }
    if (!res.ok) throw httpImageError(res.status)
    return firstImage(await res.json().catch(() => null))
  }

  async stylize(req: StylizeRequest): Promise<ImageResult> {
    const form = new FormData()
    form.append('model', this.model)
    form.append('prompt', req.prompt)
    form.append('size', SIZE)
    form.append('image', new Blob([new Uint8Array(req.image)], { type: req.imageMime }), 'source.png')
    let res: Response
    try {
      res = await fetch(`${BASE}/v1/images/edits`, {
        method: 'POST',
        headers: { authorization: `Bearer ${this.apiKey}` },
        body: form,
      })
    } catch {
      throw new ImageError('Could not reach the image AI. Check the connection.', 'network')
    }
    if (!res.ok) throw httpImageError(res.status)
    return firstImage(await res.json().catch(() => null))
  }
}
