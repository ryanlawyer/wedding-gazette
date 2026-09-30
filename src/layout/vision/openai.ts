import OpenAI, { APIConnectionError, APIError, AuthenticationError, RateLimitError } from 'openai'
import { isOutOfCredit, safeCodes } from '@/lib/providerLog'
import { PROVIDER_BASE_URL } from '@/settings/providers'
import { critiquePrompt, VISION_SYSTEM_PROMPT } from './prompt'
import { critiqueJsonSchema, parseCritique } from './reply'
import type { CritiqueResult, PageContext } from './schemas'
import { VISION_BUSY, VISION_KEY_REJECTED, VISION_QUOTA, VISION_UNEXPECTED, VISION_UNREACHABLE, VisionError, visionFailed, type VisionProvider } from './types'

type ChatClient = Pick<OpenAI, 'chat'>

/** OpenAI looks at the page as an image data URL and answers in JSON-schema structured output. */
export class OpenAiVisionProvider implements VisionProvider {
  constructor(private readonly client: ChatClient, private readonly model: string) {}

  async critiquePage(image: Buffer, context: PageContext): Promise<CritiqueResult> {
    let completion
    try {
      completion = await this.client.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: VISION_SYSTEM_PROMPT },
          {
            role: 'user',
            content: [
              { type: 'text', text: critiquePrompt(context) },
              { type: 'image_url', image_url: { url: `data:image/png;base64,${image.toString('base64')}` } },
            ],
          },
        ],
        response_format: { type: 'json_schema', json_schema: { name: 'page_critique', schema: critiqueJsonSchema(), strict: false } },
      })
    } catch (err) {
      throw openAiError(err)
    }
    const message = completion.choices?.[0]?.message
    if (message?.refusal) throw new VisionError(VISION_UNEXPECTED)
    return parseCritique(message?.content)
  }
}

/** Map an SDK error to a friendly message, never echoing the provider's body (which may hold the key). */
function openAiError(err: unknown): VisionError {
  if (err instanceof APIConnectionError) return new VisionError(VISION_UNREACHABLE, 'network')
  if (err instanceof APIError) {
    // OpenAI answers 429 for both "slow down" and "no credit left"; only its `code` or `type` tells them apart.
    const codes = safeCodes(err.code, err.type)
    if (isOutOfCredit(err.status, codes)) return new VisionError(VISION_QUOTA, err.status, codes[0])
    if (err instanceof AuthenticationError) return new VisionError(VISION_KEY_REJECTED, err.status, codes[0])
    if (err instanceof RateLimitError) return new VisionError(VISION_BUSY, err.status, codes[0])
    return visionFailed(err.status, codes)
  }
  return new VisionError(VISION_UNREACHABLE, 'network')
}

// logLevel 'off' overrides an inherited OPENAI_LOG=debug, which would log a raw provider error body.
export const openaiVision = (apiKey: string, model: string): OpenAiVisionProvider =>
  new OpenAiVisionProvider(new OpenAI({ apiKey, baseURL: `${PROVIDER_BASE_URL.openai}/v1`, logLevel: 'off' }), model)
