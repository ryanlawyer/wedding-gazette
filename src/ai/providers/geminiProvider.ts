import { ApiError, GoogleGenAI } from '@google/genai'
import { z } from 'zod'
import { geminiCodes } from '@/lib/providerLog'
import { fillPrompt, layoutsPrompt, planPrompt } from '@/layout/prompts'
import { rearrangePrompt } from '@/layout/rearrange/prompt'
import { rearrangeResult } from '@/layout/rearrange/schemas'
import { fillResult, generateResult, planResult } from '@/layout/schemas'
import { adPrompt, cluesPrompt, draftPrompt, extraPrompt, interviewPrompt, mastheadsPrompt, rewritePrompt, SYSTEM_PROMPT } from '../prompts'
import { WritingError, type WritingProvider } from '../provider'
import { adResult, cluesResult, draftResult, extraResult, interviewResult, mastheadsResult } from '../schemas'
import { parseStructured, toResponseJsonSchema, WRITING_BUSY, WRITING_KEY_REJECTED, WRITING_UNREACHABLE, writingFailed } from './support'

/** Non-STOP finish reasons that mean the model refused rather than answered. */
const BLOCKED = new Set(['SAFETY', 'RECITATION', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII', 'IMAGE_SAFETY', 'IMAGE_PROHIBITED_CONTENT'])

type GenAiClient = Pick<GoogleGenAI, 'models'>

/** Writing provider backed by Google's `@google/genai` SDK with JSON-schema structured output. */
export class GeminiProvider implements WritingProvider {
  constructor(private readonly client: GenAiClient, private readonly model: string) {}

  private async ask<T>(prompt: string, schema: z.ZodType<T>): Promise<T> {
    let response
    try {
      response = await this.client.models.generateContent({
        model: this.model,
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_PROMPT,
          responseMimeType: 'application/json',
          responseJsonSchema: toResponseJsonSchema(schema),
        },
      })
    } catch (err) {
      throw geminiError(err)
    }
    // A blocked prompt comes back with a blockReason and no candidates; a blocked answer comes
    // back as a non-STOP finish reason. Both are refusals, not "empty reply".
    const finish = response.candidates?.[0]?.finishReason
    if (response.promptFeedback?.blockReason || (finish && BLOCKED.has(String(finish)))) {
      throw new WritingError('The assistant declined to write this. Try rewording your notes.')
    }
    return parseStructured(response.text, schema)
  }

  /** One tiny structured call to confirm the key and model can return valid JSON (Settings "Test"). */
  async verify(): Promise<void> {
    await this.ask('Connection test. Reply with the JSON object {"ok": true}.', z.object({ ok: z.boolean() }))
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

/** Map an SDK error to a friendly message, never echoing the provider's body (which may hold the key). */
function geminiError(err: unknown): WritingError {
  if (err instanceof ApiError) {
    // The Gemini API returns an invalid key as HTTP 400 (API_KEY_INVALID), not 401/403. Match on the
    // generic "API key" phrasing — never the raw body — so Settings still says "check the key".
    const badKey = err.status === 401 || err.status === 403 || (err.status === 400 && /api[\s_-]?key/i.test(err.message))
    const codes = geminiCodes(err.message)
    if (badKey) return new WritingError(WRITING_KEY_REJECTED, err.status, codes[0])
    if (err.status === 429) return new WritingError(WRITING_BUSY, err.status, codes[0])
    return writingFailed(err.status, codes)
  }
  return new WritingError(WRITING_UNREACHABLE, 'network')
}

/** Build a Gemini provider from a stored connection's key and model. */
export function geminiFromConnection(apiKey: string, model: string): GeminiProvider {
  return new GeminiProvider(new GoogleGenAI({ apiKey }), model)
}
