// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { afterAll, describe, expect, it } from 'vitest'
import { dpiStatus, effectiveDpi } from './dpi'
import { processUpload } from './process'
import { createLocalStorage } from './storage'

const dir = mkdtempSync(join(tmpdir(), 'gazette-photos-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

describe('effectiveDpi', () => {
  it('uses the tighter axis for a cover crop and grades the result', () => {
    expect(effectiveDpi({ widthPx: 3000, heightPx: 2000 }, 6, 4)).toBe(500)
    expect(effectiveDpi({ widthPx: 1200, heightPx: 1200 }, 6, 4)).toBe(200)
    expect(dpiStatus(300)).toBe('ok')
    expect(dpiStatus(180)).toBe('warn')
    expect(dpiStatus(120)).toBe('error')
  })
})

describe('processUpload', () => {
  it('stores the original plus thumb and preview, and reports pixel size', async () => {
    const png = await sharp({ create: { width: 2400, height: 1600, channels: 3, background: '#888888' } }).png().toBuffer()
    const storage = createLocalStorage(dir)
    const out = await processUpload(storage, 'pub1', 'photo1', png, 'image/png')
    expect(out).toMatchObject({ widthPx: 2400, heightPx: 1600, mime: 'image/png', originalKey: 'pub1/photo1/original.png' })
    const thumb = await sharp(await storage.get(out.variants.thumb!)).metadata()
    expect(thumb.width).toBe(320)
    const preview = await sharp(await storage.get(out.variants.preview!)).metadata()
    expect(preview.width).toBe(1600)
  })
  it('makes a grayscale print copy capped at 3400 px on the long edge', async () => {
    const big = await sharp({ create: { width: 6000, height: 4000, channels: 3, background: '#aa3311' } }).jpeg().toBuffer()
    const storage = createLocalStorage(dir)
    const out = await processUpload(storage, 'pub1', 'photo3', big, 'image/jpeg')
    const print = await sharp(await storage.get(out.variants.print!)).metadata()
    expect(print.width).toBe(3400)
    expect(print.channels).toBe(1)
    expect(out.widthPx).toBe(6000)
  })
  it('rejects files that are not images', async () => {
    await expect(processUpload(createLocalStorage(dir), 'pub1', 'p2', Buffer.from('not an image'), 'image/jpeg')).rejects.toThrow(/image/)
  })
})
