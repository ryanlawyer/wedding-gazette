import sharp from 'sharp'
import type { ImageProvider, ImageResult } from './provider'

/** A tiny black-on-white PNG so tests and e2e run offline (used when AI_PROVIDER=fake). */
async function inkOnWhite(): Promise<ImageResult> {
  const black = await sharp({ create: { width: 48, height: 48, channels: 3, background: '#000000' } }).png().toBuffer()
  const data = await sharp({ create: { width: 96, height: 96, channels: 3, background: '#ffffff' } })
    .composite([{ input: black, top: 24, left: 24 }])
    .png()
    .toBuffer()
  return { data, mime: 'image/png' }
}

export const fakeImageProvider: ImageProvider = {
  generate: () => inkOnWhite(),
  stylize: () => inkOnWhite(),
}
