import { z } from 'zod'
import { getImageProvider } from '@/ai/images/getImageProvider'
import { ImageError } from '@/ai/images/provider'
import { saveImageAsPhoto } from '@/ai/images/save'
import { buildGeneratePrompt, IMAGE_KINDS } from '@/ai/images/styles'
import { getDoc } from '@/data/publicationRepo'
import { fail, ok } from '@/lib/apiResponse'
import { clientIp } from '@/lib/clientIp'
import { logProviderFailure } from '@/lib/providerLog'
import { imageLimiter } from '../limiter'

export const runtime = 'nodejs'

const bodySchema = z.object({
  publicationId: z.string().min(1),
  prompt: z.string().trim().min(1).max(2000),
  kind: z.enum(IMAGE_KINDS),
})

/** Draw an illustration or editorial cartoon in the paper's era style and store it as a normal Photo. */
export async function POST(req: Request) {
  if (!imageLimiter.hit(clientIp(req)).allowed) return fail('Too many image requests. Wait a minute and try again.', 429)

  const parsed = bodySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail(`Invalid request: ${parsed.error.issues[0]?.path.join('.') || 'input'}`, 400)
  const { publicationId, prompt, kind } = parsed.data

  const doc = await getDoc(publicationId)
  if (!doc) return fail('Not found.', 404)

  try {
    const provider = await getImageProvider()
    if (!provider) return fail('Image generation is not configured. Add an image connection on the Settings page.', 503)
    const image = await provider.generate({ prompt: buildGeneratePrompt(kind, prompt, doc.theme.preset) })
    return ok(await saveImageAsPhoto(publicationId, image, { source: 'generated', prompt }), { status: 201 })
  } catch (err) {
    if (err instanceof ImageError) {
      logProviderFailure('[provider-failure]', err, { route: 'images/generate' })
      return fail(err.message, 502)
    }
    console.error('image generate failed', err)
    return fail('The image tool hit an error. Try again.', 500)
  }
}
