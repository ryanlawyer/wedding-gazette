import { z } from 'zod'
import { getImageProvider } from '@/ai/images/getImageProvider'
import { ImageError } from '@/ai/images/provider'
import { saveImageAsPhoto } from '@/ai/images/save'
import { buildStylizePrompt, STYLIZE_STYLES } from '@/ai/images/styles'
import { getContentItem } from '@/data/contentRepo'
import { getDoc } from '@/data/publicationRepo'
import { fail, ok } from '@/lib/apiResponse'
import { clientIp } from '@/lib/clientIp'
import { logProviderFailure } from '@/lib/providerLog'
import { storage } from '@/photos/storage'
import { imageLimiter } from '../limiter'

export const runtime = 'nodejs'

const bodySchema = z.object({
  publicationId: z.string().min(1),
  photoId: z.string().min(1),
  style: z.enum(STYLIZE_STYLES),
})

/** Redraw one of the editor's own uploaded photos in a chosen style and store the result as a new Photo. */
export async function POST(req: Request) {
  if (!imageLimiter.hit(clientIp(req)).allowed) return fail('Too many image requests. Wait a minute and try again.', 429)

  const parsed = bodySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail(`Invalid request: ${parsed.error.issues[0]?.path.join('.') || 'input'}`, 400)
  const { publicationId, photoId, style } = parsed.data

  const doc = await getDoc(publicationId)
  if (!doc) return fail('Not found.', 404)
  const photo = await getContentItem(publicationId, 'photo', photoId)
  if (!photo) return fail('That photo is not part of this paper.', 404)
  // Only the editor's own uploads may be sent out to be redrawn (spec section 3 guardrail).
  if (photo.source !== 'upload') return fail('Only photos you uploaded can be restyled.', 400)

  try {
    const provider = await getImageProvider()
    if (!provider) return fail('Image generation is not configured. Add an image connection on the Settings page.', 503)

    const preview = photo.variants.preview
    const sourceBytes = await storage().get(preview ?? photo.originalKey)
    const prompt = buildStylizePrompt(style, doc.theme.preset)
    const image = await provider.stylize({ prompt, image: sourceBytes, imageMime: preview ? 'image/jpeg' : photo.mime })
    return ok(await saveImageAsPhoto(publicationId, image, { source: 'stylized', prompt, sourcePhotoId: photoId }), { status: 201 })
  } catch (err) {
    if (err instanceof ImageError) {
      logProviderFailure('[provider-failure]', err, { route: 'images/stylize' })
      return fail(err.message, 502)
    }
    console.error('image stylize failed', err)
    return fail('The image tool hit an error. Try again.', 500)
  }
}
