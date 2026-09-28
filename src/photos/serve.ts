import { getContentItem } from '@/data/contentRepo'
import { storage } from './storage'

const VARIANTS = ['thumb', 'preview', 'original'] as const

/** Stream one stored variant of a photo that belongs to `publicationId`, or 404. */
export async function servePhoto(publicationId: string, photoId: string, variant: string): Promise<Response> {
  if (!(VARIANTS as readonly string[]).includes(variant)) return new Response('Not found', { status: 404 })
  const photo = await getContentItem(publicationId, 'photo', photoId)
  if (!photo) return new Response('Not found', { status: 404 })
  const key = variant === 'original' ? photo.originalKey : photo.variants[variant as 'thumb' | 'preview']
  if (!key) return new Response('Not found', { status: 404 })
  try {
    const data = await storage().get(key)
    const type = variant === 'original' ? photo.mime : 'image/jpeg'
    return new Response(new Uint8Array(data), { headers: { 'content-type': type, 'cache-control': 'private, max-age=86400' } })
  } catch {
    return new Response('Not found', { status: 404 })
  }
}
