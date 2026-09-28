import sharp from 'sharp'
import type { Photo } from '@/domain/content'
import type { Storage } from './storage'

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024
export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'] as const

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

async function heicToJpeg(data: Buffer): Promise<Buffer> {
  const { default: convert } = await import('heic-convert')
  return Buffer.from(await convert({ buffer: new Uint8Array(data), format: 'JPEG', quality: 0.95 }))
}

export interface ProcessedPhoto {
  originalKey: string
  mime: string
  widthPx: number
  heightPx: number
  variants: Photo['variants']
}

/** Store the original (HEIC converted to JPEG), a 320px thumb, a 1600px preview, and a grayscale print copy. */
export async function processUpload(store: Storage, publicationId: string, photoId: string, data: Buffer, mime: string): Promise<ProcessedPhoto> {
  const isHeic = mime === 'image/heic' || mime === 'image/heif'
  const source = isHeic ? await heicToJpeg(data) : data
  const outMime = isHeic ? 'image/jpeg' : mime
  let meta
  try {
    meta = await sharp(source).rotate().metadata()
  } catch {
    throw new Error('That file is not a readable image.')
  }
  if (!meta.width || !meta.height) throw new Error('That file is not a readable image.')
  const upright = meta.orientation && meta.orientation >= 5
  const [widthPx, heightPx] = upright ? [meta.height, meta.width] : [meta.width, meta.height]

  const dir = `${publicationId}/${photoId}`
  const originalKey = `${dir}/original.${EXT[outMime] ?? 'jpg'}`
  const thumb = await sharp(source).rotate().resize({ width: 320, withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer()
  const preview = await sharp(source).rotate().resize({ width: 1600, withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer()
  // Print copy: black and white, about 300 dpi across a full 11.25 in sheet. Keeps PDF export light.
  const print = await sharp(source).rotate().resize({ width: 3400, height: 3400, fit: 'inside', withoutEnlargement: true }).grayscale().toColourspace('b-w').jpeg({ quality: 88 }).toBuffer()
  await Promise.all([
    store.put(originalKey, source),
    store.put(`${dir}/thumb.jpg`, thumb),
    store.put(`${dir}/preview.jpg`, preview),
    store.put(`${dir}/print.jpg`, print),
  ])
  return { originalKey, mime: outMime, widthPx, heightPx, variants: { thumb: `${dir}/thumb.jpg`, preview: `${dir}/preview.jpg`, print: `${dir}/print.jpg` } }
}
