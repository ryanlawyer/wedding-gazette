import { codesFromBody } from '@/lib/providerLog'
import { PROVIDER_BASE_URL } from '@/settings/providers'
import { httpImageError, ImageError, NO_IMAGE, type GenerateRequest, type ImageProvider, type ImageResult, type StylizeRequest } from './provider'

const BASE = PROVIDER_BASE_URL.gemini

interface InlineData { data?: string; mimeType?: string; mime_type?: string }
interface InlinePart { inlineData?: InlineData; inline_data?: InlineData }

/** First inline image in a generateContent reply, or a refusal when there is none. */
function firstImage(body: unknown): ImageResult {
  const parts = (body as { candidates?: { content?: { parts?: InlinePart[] } }[] } | null)?.candidates?.[0]?.content?.parts
  for (const part of parts ?? []) {
    const inline = part.inlineData ?? part.inline_data
    const data = inline?.data
    if (data) return { data: Buffer.from(data, 'base64'), mime: inline?.mimeType ?? inline?.mime_type ?? 'image/png' }
  }
  throw new ImageError(NO_IMAGE)
}

/** Google Gemini image models via the generateContent REST endpoint. */
export class GeminiImageProvider implements ImageProvider {
  constructor(private readonly apiKey: string, private readonly model: string) {}

  private async call(parts: unknown[]): Promise<ImageResult> {
    const url = `${BASE}/v1beta/models/${encodeURIComponent(this.model)}:generateContent`
    let res: Response
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'x-goog-api-key': this.apiKey, 'content-type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['IMAGE'] } }),
      })
    } catch {
      throw new ImageError('Could not reach the image AI. Check the connection.', 'network')
    }
    if (!res.ok) throw httpImageError(res.status, codesFromBody(await res.json().catch(() => null), ['status']))
    return firstImage(await res.json().catch(() => null))
  }

  generate(req: GenerateRequest): Promise<ImageResult> {
    return this.call([{ text: req.prompt }])
  }

  stylize(req: StylizeRequest): Promise<ImageResult> {
    return this.call([{ text: req.prompt }, { inlineData: { mimeType: req.imageMime, data: req.image.toString('base64') } }])
  }
}
