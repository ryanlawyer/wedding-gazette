import { randomUUID } from 'node:crypto'
import { createPhotoRecord } from '@/data/contentRepo'
import { getRevision } from '@/data/publicationRepo'
import { fail, ok } from '@/lib/apiResponse'
import { ACCEPTED_TYPES, MAX_UPLOAD_BYTES, processUpload } from '@/photos/process'
import { storage } from '@/photos/storage'

export const runtime = 'nodejs'

const typeOf = (file: File): string => {
  if (file.type) return file.type
  return /\.(heic|heif)$/i.test(file.name) ? 'image/heic' : ''
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if ((await getRevision(id)) === null) return fail('Not found.', 404)
  const form = await req.formData().catch(() => null)
  const file = form?.get('file')
  if (!(file instanceof File)) return fail('Choose a photo to upload.', 400)
  const mime = typeOf(file)
  if (!(ACCEPTED_TYPES as readonly string[]).includes(mime)) return fail('Photos must be JPEG, PNG, WebP, or HEIC.', 400)
  if (file.size > MAX_UPLOAD_BYTES) return fail('That photo is over 25 MB. Export a smaller copy and try again.', 400)

  const photoId = randomUUID()
  try {
    const processed = await processUpload(storage(), id, photoId, Buffer.from(await file.arrayBuffer()), mime)
    return ok(await createPhotoRecord(id, { id: photoId, ...processed }), { status: 201 })
  } catch (err) {
    await storage().removePrefix(`${id}/${photoId}`).catch(() => undefined)
    if (err instanceof Error && /readable image/.test(err.message)) return fail(err.message, 400)
    console.error('photo upload failed', err)
    return fail('Could not process that photo.', 500)
  }
}
