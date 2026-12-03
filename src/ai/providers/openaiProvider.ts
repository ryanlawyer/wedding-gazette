import OpenAI, { APIConnectionError, APIError, AuthenticationError, RateLimitError } from 'openai'
import { z } from 'zod'
import { fillPrompt, layoutsPrompt, planPrompt } from '@/layout/prompts'
import { rearrangePrompt } from '@/layout/rearrange/prompt'
import { rearrangeResult } from '@/layout/rearrange/schemas'
import { fillResult, generateResult, planResult } from '@/layout/schemas'
import { isOutOfCredit, safeCodes } from '@/lib/providerLog'
import { PROVIDER_BASE_URL } from '@/settings/providers'
import { adPrompt, cluesPrompt, draftPrompt, extraPrompt, interviewPrompt, mastheadsPrompt, rewritePrompt, SYSTEM_PROMPT } from '../prompts'
import { WritingError, type WritingProvider } from '../provider'
import { adResult, cluesResult, draftResult, extraResult, interviewResult, mastheadsResult } from '../schemas'
import { parseStructured, toResponseJsonSchema, WRITING_BUSY, WRITING_KEY_REJECTED, WRITING_QUOTA, WRITING_UNREACHABLE, writingFailed } from './support'

type ChatClient = Pick<OpenAI, 'chat'>

/**
 * Writing provider backed by the `openai` SDK. OpenRouter reuses this class with a different base URL.
 * The reply is requested as `response_format: json_schema` (non-strict) and validated with Zod, so a
 * model that cannot honor the schema is caught by the Zod check rather than trusted.
 */
export class OpenAiProvider implements WritingProvider {
  constructor(private readonly client: ChatClient, private readonly model: string) {}

  private async ask<T>(name: string, prompt: string, schema: z.ZodType<T>): Promise<T> {
    let completion
    try {
      completion = await this.client.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: prompt },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { name, schema: toResponseJsonSchema(schema), strict: false },
        },
      })
    } catch (err) {
      throw openAiError(err)
    }
    const message = completion.choices?.[0]?.message
    if (message?.refusal) throw new WritingError('The assistant declined to write this. Try rewording your notes.')
    return parseStructured(message?.content, schema)
  }

  /** One tiny structured call to confirm the key and model can return valid JSON (Settings "Test"). */
  async verify(): Promise<void> {
    await this.ask('connection_test', 'Connection test. Reply with the JSON object {"ok": true}.', z.object({ ok: z.boolean() }))
  }

  interview = (r: Parameters<WritingProvider['interview']>[0]) => this.ask('interview', interviewPrompt(r), interviewResult)
  draft = (r: Parameters<WritingProvider['draft']>[0]) => this.ask('draft', draftPrompt(r), draftResult)
  rewrite = (r: Parameters<WritingProvider['rewrite']>[0]) => this.ask('rewrite', rewritePrompt(r), draftResult)
  writeAd = (r: Parameters<WritingProvider['writeAd']>[0]) => this.ask('ad', adPrompt(r), adResult)
  writeExtra = (r: Parameters<WritingProvider['writeExtra']>[0]) => this.ask('extra', extraPrompt(r), extraResult)
  writeClues = (r: Parameters<WritingProvider['writeClues']>[0]) => this.ask('clues', cluesPrompt(r), cluesResult)
  suggestMastheads = (r: Parameters<WritingProvider['suggestMastheads']>[0]) => this.ask('mastheads', mastheadsPrompt(r), mastheadsResult)
  planPaper = (r: Parameters<WritingProvider['planPaper']>[0]) => this.ask('plan_paper', planPrompt(r), planResult)
  fillPage = (r: Parameters<WritingProvider['fillPage']>[0]) => this.ask('fill_page', fillPrompt(r), fillResult)
  generateLayouts = (r: Parameters<WritingProvider['generateLayouts']>[0]) => this.ask('generate_layouts', layoutsPrompt(r), generateResult)
  rearrangePage = (r: Parameters<WritingProvider['rearrangePage']>[0]) => this.ask('rearrange_page', rearrangePrompt(r), rearrangeResult)
}

/** Map an SDK error to a friendly message, never echoing the provider's body (which may hold the key). */
function openAiError(err: unknown): WritingError {
  if (err instanceof APIConnectionError) return new WritingError(WRITING_UNREACHABLE, 'network')
  if (err instanceof APIError) {
    // OpenAI answers 429 for both "slow down" and "no credit left"; only its `code` or `type` tells them apart.
    const codes = safeCodes(err.code, err.type)
    if (isOutOfCredit(err.status, codes)) return new WritingError(WRITING_QUOTA, err.status, codes[0])
    if (err instanceof AuthenticationError) return new WritingError(WRITING_KEY_REJECTED, err.status, codes[0])
    if (err instanceof RateLimitError) return new WritingError(WRITING_BUSY, err.status, codes[0])
    return writingFailed(err.status, codes)
  }
  return new WritingError(WRITING_UNREACHABLE, 'network')
}

// `logLevel: 'off'` overrides an inherited OPENAI_LOG=debug, which would otherwise log a raw
// non-JSON provider error body before openAiError() sanitizes the exception.
/** Build an OpenAI provider from a stored connection's key and model. */
export function openaiFromConnection(apiKey: string, model: string): OpenAiProvider {
  return new OpenAiProvider(new OpenAI({ apiKey, logLevel: 'off' }), model)
}

/** Build an OpenRouter provider: the same OpenAI SDK pointed at OpenRouter's base URL. */
export function openrouterFromConnection(apiKey: string, model: string): OpenAiProvider {
  return new OpenAiProvider(new OpenAI({ apiKey, baseURL: PROVIDER_BASE_URL.openrouter, logLevel: 'off' }), model)
}
