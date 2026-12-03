import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'
import { safeCodes } from '@/lib/providerLog'
import { WritingError, type WritingProvider } from './provider'
import { WRITING_BUSY, WRITING_KEY_REJECTED, WRITING_UNREACHABLE, writingFailed } from './providers/support'
import { adPrompt, cluesPrompt, draftPrompt, extraPrompt, interviewPrompt, mastheadsPrompt, rewritePrompt, SYSTEM_PROMPT } from './prompts'
import { fillPrompt, layoutsPrompt, planPrompt } from '@/layout/prompts'
import { rearrangePrompt } from '@/layout/rearrange/prompt'
import { rearrangeResult } from '@/layout/rearrange/schemas'
import { fillResult, generateResult, planResult } from '@/layout/schemas'
import { adResult, cluesResult, draftResult, extraResult, interviewResult, mastheadsResult } from './schemas'

export const MODEL = 'claude-opus-5'

/** Server-side only. Thinking is on by default for this model; a declined request is retried on Anthropic's recommended fallback model. */
export class ClaudeProvider implements WritingProvider {
  /** With no client and no model it behaves as before: the env key and `claude-opus-5`. */
  constructor(
    private readonly client: Anthropic = new Anthropic({ logLevel: 'off' }),
    private readonly model: string = MODEL,
  ) {}

  private async ask<T>(prompt: string, schema: z.ZodType<T>, maxTokens = 16_000): Promise<T> {
    let response
    try {
      response = await this.client.beta.messages.parse({
        model: this.model,
        max_tokens: maxTokens,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: prompt }],
        output_config: { format: betaZodOutputFormat(schema) },
      })
    } catch (err) {
      if (err instanceof Anthropic.RateLimitError) throw new WritingError(WRITING_BUSY, err.status, err.type)
      if (err instanceof Anthropic.AuthenticationError) throw new WritingError(WRITING_KEY_REJECTED, err.status, err.type)
      if (err instanceof Anthropic.APIConnectionError) throw new WritingError(WRITING_UNREACHABLE, 'network')
      if (err instanceof Anthropic.APIError) throw writingFailed(err.status, safeCodes(err.type))
      throw err
    }
    if (response.stop_reason === 'refusal') throw new WritingError('The assistant declined to write this. Try rewording your notes.')
    if (!response.parsed_output) throw new WritingError('The assistant returned something unexpected. Try again.')
    return response.parsed_output as T
  }

  /** One tiny structured call to confirm the key and model work (used by the Settings "Test" button). */
  async verify(): Promise<void> {
    await this.ask('Connection test. Reply with the JSON object {"ok": true}.', z.object({ ok: z.boolean() }), 64)
  }

  interview = (r: Parameters<WritingProvider['interview']>[0]) => this.ask(interviewPrompt(r), interviewResult)
  draft = (r: Parameters<WritingProvider['draft']>[0]) => this.ask(draftPrompt(r), draftResult)
  rewrite = (r: Parameters<WritingProvider['rewrite']>[0]) => this.ask(rewritePrompt(r), draftResult)
  writeAd = (r: Parameters<WritingProvider['writeAd']>[0]) => this.ask(adPrompt(r), adResult)
  writeExtra = (r: Parameters<WritingProvider['writeExtra']>[0]) => this.ask(extraPrompt(r), extraResult)
  writeClues = (r: Parameters<WritingProvider['writeClues']>[0]) => this.ask(cluesPrompt(r), cluesResult)
  suggestMastheads = (r: Parameters<WritingProvider['suggestMastheads']>[0]) => this.ask(mastheadsPrompt(r), mastheadsResult)
  planPaper = (r: Parameters<WritingProvider['planPaper']>[0]) => this.ask(planPrompt(r), planResult)
  fillPage = (r: Parameters<WritingProvider['fillPage']>[0]) => this.ask(fillPrompt(r), fillResult)
  generateLayouts = (r: Parameters<WritingProvider['generateLayouts']>[0]) => this.ask(layoutsPrompt(r), generateResult)
  rearrangePage = (r: Parameters<WritingProvider['rearrangePage']>[0]) => this.ask(rearrangePrompt(r), rearrangeResult)
}

/** Build a Claude provider from a stored connection's key and model. */
export function claudeFromConnection(apiKey: string, model: string): ClaudeProvider {
  return new ClaudeProvider(new Anthropic({ apiKey, logLevel: 'off' }), model)
}
