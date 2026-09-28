import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import type { z } from 'zod'
import { WritingError, type WritingProvider } from './provider'
import { adPrompt, cluesPrompt, draftPrompt, extraPrompt, interviewPrompt, mastheadsPrompt, rewritePrompt, SYSTEM_PROMPT } from './prompts'
import { adResult, cluesResult, draftResult, extraResult, interviewResult, mastheadsResult } from './schemas'

export const MODEL = 'claude-opus-5'

/** Server-side only. Thinking is on by default for this model; a declined request is retried on Anthropic's recommended fallback model. */
export class ClaudeProvider implements WritingProvider {
  constructor(private readonly client: Anthropic = new Anthropic()) {}

  private async ask<T>(prompt: string, schema: z.ZodType<T>): Promise<T> {
    let response
    try {
      response = await this.client.beta.messages.parse({
        model: MODEL,
        max_tokens: 16_000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: prompt }],
        output_config: { format: betaZodOutputFormat(schema) },
      })
    } catch (err) {
      if (err instanceof Anthropic.RateLimitError) throw new WritingError('The writing assistant is busy. Try again in a minute.')
      if (err instanceof Anthropic.AuthenticationError) throw new WritingError('The AI key was rejected. Check ANTHROPIC_API_KEY.')
      if (err instanceof Anthropic.APIConnectionError) throw new WritingError('Could not reach the writing assistant. Check the connection.')
      throw err
    }
    if (response.stop_reason === 'refusal') throw new WritingError('The assistant declined to write this. Try rewording your notes.')
    if (!response.parsed_output) throw new WritingError('The assistant returned something unexpected. Try again.')
    return response.parsed_output as T
  }

  interview = (r: Parameters<WritingProvider['interview']>[0]) => this.ask(interviewPrompt(r), interviewResult)
  draft = (r: Parameters<WritingProvider['draft']>[0]) => this.ask(draftPrompt(r), draftResult)
  rewrite = (r: Parameters<WritingProvider['rewrite']>[0]) => this.ask(rewritePrompt(r), draftResult)
  writeAd = (r: Parameters<WritingProvider['writeAd']>[0]) => this.ask(adPrompt(r), adResult)
  writeExtra = (r: Parameters<WritingProvider['writeExtra']>[0]) => this.ask(extraPrompt(r), extraResult)
  writeClues = (r: Parameters<WritingProvider['writeClues']>[0]) => this.ask(cluesPrompt(r), cluesResult)
  suggestMastheads = (r: Parameters<WritingProvider['suggestMastheads']>[0]) => this.ask(mastheadsPrompt(r), mastheadsResult)
}
