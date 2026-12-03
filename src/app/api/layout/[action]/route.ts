import type { z } from 'zod'
import { getProvider } from '@/ai/getProvider'
import { WritingError, type WritingProvider } from '@/ai/provider'
import { createRateLimiter } from '@/auth/rateLimit'
import { fail, ok } from '@/lib/apiResponse'
import { clientIp } from '@/lib/clientIp'
import { logProviderFailure } from '@/lib/providerLog'
import { rearrangeRequest } from '@/layout/rearrange/schemas'
import { fillRequest, generateRequest, planRequest } from '@/layout/schemas'

type Action = { schema: z.ZodType; run: (p: WritingProvider, input: never) => Promise<unknown> }

// The server only relays the model's proposal. Validation and applying happen in the editor, and
// nothing here touches the document.
const ACTIONS: Record<string, Action> = {
  plan: { schema: planRequest, run: (p, i) => p.planPaper(i) },
  fill: { schema: fillRequest, run: (p, i) => p.fillPage(i) },
  generate: { schema: generateRequest, run: (p, i) => p.generateLayouts(i) },
  rearrange: { schema: rearrangeRequest, run: (p, i) => p.rearrangePage(i) },
}

const limiter = createRateLimiter({ max: 10, windowMs: 60_000 })

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params
  const handler = Object.hasOwn(ACTIONS, action) ? ACTIONS[action] : undefined
  if (!handler) return fail('Unknown layout action.', 404)
  if (!limiter.hit(clientIp(req)).allowed) return fail('Too many layout requests. Wait a minute and try again.', 429)

  const parsed = handler.schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail(`Invalid request: ${parsed.error.issues[0]?.path.join('.') || 'input'}`, 400)
  try {
    // Resolve inside the try so a connection's WritingError (unsupported provider, unreadable key) surfaces with 502.
    const provider = await getProvider()
    if (!provider) return fail('AI writing is not configured. Add a connection on the Settings page or set ANTHROPIC_API_KEY.', 503)
    return ok(await handler.run(provider, parsed.data as never))
  } catch (err) {
    if (err instanceof WritingError) {
      logProviderFailure('[provider-failure]', err, { route: `layout/${action}` })
      return fail(err.message, 502)
    }
    console.error(`Layout ${action} failed`, err)
    return fail('The layout assistant hit an error. Try again.', 500)
  }
}
