import { ApiError, GoogleGenAI } from '@google/genai'
import { geminiCodes } from '@/lib/providerLog'
import { PROVIDER_BASE_URL } from '@/settings/providers'
import { critiquePrompt, VISION_SYSTEM_PROMPT } from './prompt'
import { critiqueJsonSchema, parseCritique } from './reply'
import type { CritiqueResult, PageContext } from './schemas'
import { VISION_BUSY, VISION_KEY_REJECTED, VISION_UNEXPECTED, VISION_UNREACHABLE, VisionError, visionFailed, type VisionProvider } from './types'

type GenAiClient = Pick<GoogleGenAI, 'models'>

/** Non-STOP finish reasons that mean the model refused rather than answered. */
const BLOCKED = new Set(['SAFETY', 'RECITATION', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII', 'IMAGE_SAFETY', 'IMAGE_PROHIBITED_CONTENT'])

/** Gemini looks at the page as inline image data and answers in JSON-schema structured output. */
export class GeminiVisionProvider implements VisionProvider {
  constructor(private readonly client: GenAiClient, private readonly model: string) {}

  async critiquePage(image: Buffer, context: PageContext): Promise<CritiqueResult> {
    let response
    try {
      response = await this.client.models.generateContent({
        model: this.model,
        contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'image/png', data: image.toString('base64') } }, { text: critiquePrompt(context) }] }],
        config: { systemInstruction: VISION_SYSTEM_PROMPT, responseMimeType: 'application/json', responseJsonSchema: critiqueJsonSchema() },
      })
    } catch (err) {
      throw geminiError(err)
    }
    const finish = response.candidates?.[0]?.finishReason
    if (response.promptFeedback?.blockReason || (finish && BLOCKED.has(String(finish)))) throw new VisionError(VISION_UNEXPECTED)
    return parseCritique(response.text)
  }
}

/** Map an SDK error to a friendly message, never echoing the provider's body (which may hold the key). */
function geminiError(err: unknown): VisionError {
  if (err instanceof ApiError) {
    // Gemini reports an invalid key as HTTP 400 (API_KEY_INVALID), so match the generic phrase, not the body.
    const badKey = err.status === 401 || err.status === 403 || (err.status === 400 && /api[\s_-]?key/i.test(err.message))
    const codes = geminiCodes(err.message)
    if (badKey) return new VisionError(VISION_KEY_REJECTED, err.status, codes[0])
    if (err.status === 429) return new VisionError(VISION_BUSY, err.status, codes[0])
    return visionFailed(err.status, codes)
  }
  return new VisionError(VISION_UNREACHABLE, 'network')
}

export const geminiVision = (apiKey: string, model: string): GeminiVisionProvider =>
  new GeminiVisionProvider(new GoogleGenAI({ apiKey, httpOptions: { baseUrl: PROVIDER_BASE_URL.gemini } }), model)
