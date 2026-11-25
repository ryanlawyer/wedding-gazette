import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyContentMap, type Ad, type Photo } from '@/domain/content'
import { RenderProvider, type RenderContextValue } from '@/renderer/RenderContext'
import { AdBlock } from '@/renderer/blocks/boxBlocks'
import { newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { useContentStore } from '../contentStore'
import { AdPhotoPicker } from './AdPhotoPicker'

const photo: Photo = {
  id: 'ph1', publicationId: 'pub', originalKey: 'k', mime: 'image/png', widthPx: 400, heightPx: 200,
  caption: 'Company logo', credit: '', variants: {}, treatment: 'halftone', source: 'upload',
}
const ad: Ad = { id: 'ad1', publicationId: 'pub', adKind: 'display', headline: 'Hire Sam', body: '', imagePhotoId: null, style: {} }

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ success: true, data: {} }), { status: 200 })))
  const content = emptyContentMap()
  useContentStore.getState().setAll('pub', { ...content, photos: { ph1: photo }, ads: { ad1: ad } })
})

const current = () => useContentStore.getState().content.ads.ad1

describe('AdPhotoPicker', () => {
  it('sets the ad image from a Photobook photo, and removes it again', () => {
    const { rerender } = render(<AdPhotoPicker ad={current()} />)
    expect(screen.queryByRole('button', { name: 'Remove image' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Use photo: Company logo' }))
    expect(current().imagePhotoId).toBe('ph1')

    rerender(<AdPhotoPicker ad={current()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Remove image' }))
    expect(current().imagePhotoId).toBeNull()
  })

  it('renders the chosen photo inside the ad, fitted and with its treatment', () => {
    const block = { ...newBlock('ad', {}, sequentialIds('b')), content: { type: 'ref' as const, contentType: 'ad' as const, contentId: 'ad1' } }
    const value = {
      content: { ...emptyContentMap(), photos: { ph1: photo }, ads: { ad1: { ...ad, imagePhotoId: 'ph1' } } },
      photoSrc: (p: Photo) => `/img/${p.id}`, mode: 'edit',
    } as unknown as RenderContextValue
    const { container } = render(<RenderProvider value={value}><AdBlock block={block} /></RenderProvider>)
    const frame = container.querySelector('.gz-ad-illustration')
    expect(frame?.className).toContain('gz-treat-halftone')
    expect(frame?.querySelector('img')?.getAttribute('src')).toBe('/img/ph1')
  })
})
