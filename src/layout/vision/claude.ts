import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { safeCodes } from '@/lib/providerLog'
import { PROVIDER_BASE_URL } from '@/settings/providers'
import { critiquePrompt, VISION_SYSTEM_PROMPT } from './prompt'
import { critiqueResult, type CritiqueResult, type PageContext } from './schemas'
import { VISION_BUSY, VISION_KEY_REJECTED, VISION_UNEXPECTED, VISION_UNREACHABLE, VisionError, visionFailed, type VisionProvider } from './types'

type ClaudeClient = Pick<Anthropic, 'beta'>

/** Claude looks at the page as a base64 image content block and answers in structured JSON. */
export class ClaudeVisionProvider implements VisionProvider {
  constructor(private readonly client: ClaudeClient, private readonly model: string) {}

  async critiquePage(image: Buffer, context: PageContext): Promise<CritiqueResult> {
    let response
    try {
      response = await this.client.beta.messages.parse({
        model: this.model,
        max_tokens: 4_000,
        system: VISION_SYSTEM_PROMPT,
        messages: [{
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: 'image/png', data: image.toString('base64') } },
            { type: 'text', text: critiquePrompt(context) },
          ],
        }],
        output_config: { format: betaZodOutputFormat(critiqueResult) },
      })
    } catch (err) {
      throw claudeError(err)
    }
    if (response.stop_reason === 'refusal' || !response.parsed_output) throw new VisionError(VISION_UNEXPECTED)
    return response.parsed_output as CritiqueResult
  }
}

/** Map an SDK error to a friendly message, never echoing the provider's body (which may hold the key). */
function claudeError(err: unknown): VisionError {
  if (err instanceof Anthropic.AuthenticationError) return new VisionError(VISION_KEY_REJECTED, err.status, err.type)
  if (err instanceof Anthropic.RateLimitError) return new VisionError(VISION_BUSY, err.status, err.type)
  if (err instanceof Anthropic.APIConnectionError) return new VisionError(VISION_UNREACHABLE, 'network')
  return err instanceof Anthropic.APIError ? visionFailed(err.status, safeCodes(err.type)) : visionFailed()
}

export const claudeVision = (apiKey: string, model: string): ClaudeVisionProvider =>
  new ClaudeVisionProvider(new Anthropic({ apiKey, baseURL: PROVIDER_BASE_URL.anthropic, logLevel: 'off' }), model)
