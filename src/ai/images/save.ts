import { randomUUID } from 'node:crypto'
import { createPhotoRecord } from '@/data/contentRepo'
import type { Photo, PhotoSource } from '@/domain/content'
import { processUpload } from '@/photos/process'
import { storage } from '@/photos/storage'
import type { ImageResult } from './provider'

/** Run image bytes through the normal upload pipeline and store a Photo with its AI provenance and an "Illustration" credit. */
export async function saveImageAsPhoto(
  publicationId: string,
  image: ImageResult,
  meta: { source: PhotoSource; prompt: string; sourcePhotoId?: string | null },
): Promise<Photo> {
  const photoId = randomUUID()
  try {
    const processed = await processUpload(storage(), publicationId, photoId, image.data, image.mime)
    return await createPhotoRecord(publicationId, {
      id: photoId,
      ...processed,
      source: meta.source,
      prompt: meta.prompt,
      sourcePhotoId: meta.sourcePhotoId ?? null,
      credit: 'Illustration',
    })
  } catch (err) {
    await storage().removePrefix(`${publicationId}/${photoId}`).catch(() => undefined)
    throw err
  }
}
