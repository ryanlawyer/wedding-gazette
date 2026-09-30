import type { z } from 'zod'
import { getProvider } from '@/ai/getProvider'
import { WritingError, type WritingProvider } from '@/ai/provider'
import {
  adRequest, cluesRequest, draftRequest, extraRequest, interviewRequest, mastheadsRequest, rewriteRequest,
} from '@/ai/schemas'
import { createRateLimiter } from '@/auth/rateLimit'
import { fail, ok } from '@/lib/apiResponse'
import { clientIp } from '@/lib/clientIp'
import { logProviderFailure } from '@/lib/providerLog'

type Action = { schema: z.ZodType; run: (p: WritingProvider, input: never) => Promise<unknown> }

const ACTIONS: Record<string, Action> = {
  interview: { schema: interviewRequest, run: (p, i) => p.interview(i) },
  draft: { schema: draftRequest, run: (p, i) => p.draft(i) },
  rewrite: { schema: rewriteRequest, run: (p, i) => p.rewrite(i) },
  ad: { schema: adRequest, run: (p, i) => p.writeAd(i) },
  extra: { schema: extraRequest, run: (p, i) => p.writeExtra(i) },
  clues: { schema: cluesRequest, run: (p, i) => p.writeClues(i) },
  mastheads: { schema: mastheadsRequest, run: (p, i) => p.suggestMastheads(i) },
}

const limiter = createRateLimiter({ max: 30, windowMs: 60_000 })

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params
  const handler = ACTIONS[action]
  if (!handler) return fail('Unknown writing action.', 404)
  if (!limiter.hit(clientIp(req)).allowed) return fail('Too many writing requests. Wait a minute and try again.', 429)

  const parsed = handler.schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail(`Invalid request: ${parsed.error.issues[0]?.path.join('.') || 'input'}`, 400)
  try {
    // Resolve inside the try so a connection's WritingError (unsupported provider, unreadable key) surfaces with 502.
    const provider = await getProvider()
    if (!provider) return fail('AI writing is not configured. Add a connection on the Settings page or set ANTHROPIC_API_KEY.', 503)
    return ok(await handler.run(provider, parsed.data as never))
  } catch (err) {
    if (err instanceof WritingError) {
      logProviderFailure('[provider-failure]', err, { route: `ai/${action}` })
      return fail(err.message, 502)
    }
    console.error(`AI ${action} failed`, err)
    return fail('The writing assistant hit an error. Try again.', 500)
  }
}
