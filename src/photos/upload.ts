import { randomUUID } from 'node:crypto'
import { createPhotoRecord } from '@/data/contentRepo'
import { fail, ok } from '@/lib/apiResponse'
import { ACCEPTED_TYPES, MAX_UPLOAD_BYTES, processUpload } from './process'
import { storage } from './storage'

const typeOf = (file: File): string => {
  if (file.type) return file.type
  return /\.(heic|heif)$/i.test(file.name) ? 'image/heic' : ''
}

/**
 * The one photo upload: read the multipart `file` field, check type and size, store the variants and the record.
 * Used by the Photobook route and the connector's one-time upload route. The caller has already checked the paper exists.
 */
export async function receivePhotoUpload(req: Request, publicationId: string, extra: { caption?: string } = {}) {
  const form = await req.formData().catch(() => null)
  const file = form?.get('file')
  if (!(file instanceof File)) return fail('Choose a photo to upload.', 400)
  const mime = typeOf(file)
  if (!(ACCEPTED_TYPES as readonly string[]).includes(mime)) return fail('Photos must be JPEG, PNG, WebP, or HEIC.', 400)
  if (file.size > MAX_UPLOAD_BYTES) return fail('That photo is over 25 MB. Export a smaller copy and try again.', 400)

  const photoId = randomUUID()
  try {
    const processed = await processUpload(storage(), publicationId, photoId, Buffer.from(await file.arrayBuffer()), mime)
    const photo = await createPhotoRecord(publicationId, { id: photoId, ...processed, ...extra })
    return ok(photo, { status: 201 })
  } catch (err) {
    await storage().removePrefix(`${publicationId}/${photoId}`).catch(() => undefined)
    if (err instanceof Error && /readable image/.test(err.message)) return fail(err.message, 400)
    console.error('photo upload failed', err)
    return fail('Could not process that photo.', 500)
  }
}
