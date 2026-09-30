import { WritingError } from '@/ai/provider'
import { createRateLimiter } from '@/auth/rateLimit'
import { createSessionToken } from '@/auth/session'
import { env } from '@/config/env'
import { getDoc } from '@/data/publicationRepo'
import { renderPageImage } from '@/export/pdf'
import { fail, ok } from '@/lib/apiResponse'
import { clientIp } from '@/lib/clientIp'
import { logProviderFailure } from '@/lib/providerLog'
import { polishRequest } from '@/layout/vision/schemas'
import { getVisionProvider } from '@/layout/vision/resolve'

export const runtime = 'nodejs'
export const maxDuration = 120

// Screenshots start a headless browser, so polish has its own, tighter limit than the other layout actions.
const limiter = createRateLimiter({ max: 5, windowMs: 60_000 })

/**
 * Screenshot one saved page and ask the vision model what to fix. The reply is the model's raw proposal:
 * the editor validates it against the live document, and nothing here touches the document.
 */
export async function POST(req: Request) {
  if (!limiter.hit(clientIp(req)).allowed) return fail('Too many polish requests. Wait a minute and try again.', 429)

  const parsed = polishRequest.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail(`Invalid request: ${parsed.error.issues[0]?.path.join('.') || 'input'}`, 400)
  const { publicationId, pageNumber, context } = parsed.data
  try {
    // Resolve the model first, so a missing connection answers before a browser is started.
    const vision = await getVisionProvider()
    if (!vision) return fail('Page polish is not set up. Add a vision connection on the Settings page.', 503)
    const doc = await getDoc(publicationId)
    if (!doc || pageNumber > doc.pages.length) return fail('Not found.', 404)
    const image = await renderPageImage(publicationId, pageNumber, await createSessionToken(env().SESSION_SECRET))
    return ok(await vision.critiquePage(image, context))
  } catch (err) {
    if (err instanceof WritingError) {
      logProviderFailure('[provider-failure]', err, { route: 'layout/polish' })
      return fail(err.message, 502)
    }
    console.error('Layout polish failed', err)
    return fail('Could not look at the page. Try again.', 500)
  }
}
