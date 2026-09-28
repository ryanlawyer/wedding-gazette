'use client'

import { useState } from 'react'
import { STYLIZE_STYLES, type StylizeStyle } from '@/ai/images/styles'
import type { Ad, Photo } from '@/domain/content'
import type { Block } from '@/domain/types'
import { useContentStore } from '../contentStore'
import { Section, SelectField, TextField } from './fields'
import { useBlockEditing } from './useBlockEditing'
import { generateImage, stylizePhoto } from './imageClient'

const button = 'self-start rounded bg-black px-2 py-1 text-sm text-white disabled:opacity-50'

/** Image generation and stylization for a photo block: draw a fresh illustration/cartoon, or redraw an uploaded photo. */
export function PhotoImageTools({ block }: { block: Block }) {
  const { attach, refId } = useBlockEditing(block)
  const publicationId = useContentStore((s) => s.publicationId)
  const photos = useContentStore((s) => s.content.photos)
  const put = useContentStore((s) => s.put)
  const [prompt, setPrompt] = useState('')
  const [style, setStyle] = useState<StylizeStyle>('sketch')
  const [busy, setBusy] = useState<'illustration' | 'cartoon' | 'stylize' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const photo = refId('photo') ? photos[refId('photo')!] : undefined

  const run = async (job: 'illustration' | 'cartoon' | 'stylize', fn: () => Promise<Photo>) => {
    if (!publicationId) return
    setBusy(job); setError(null)
    try {
      const created = await fn()
      put('photo', created)
      attach('photo', created.id)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <Section title="Generate an illustration">
        <TextField label="Describe the picture" rows={2} value={prompt} onChange={setPrompt} />
        <div className="flex gap-2">
          <button type="button" className={button} disabled={busy !== null || !prompt.trim()}
            onClick={() => void run('illustration', () => generateImage(publicationId!, prompt, 'illustration'))}>
            {busy === 'illustration' ? 'Drawing…' : 'Generate illustration'}
          </button>
          <button type="button" className={button} disabled={busy !== null || !prompt.trim()}
            onClick={() => void run('cartoon', () => generateImage(publicationId!, prompt, 'cartoon'))}>
            {busy === 'cartoon' ? 'Drawing…' : 'Editorial cartoon'}
          </button>
        </div>
        {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      </Section>
      {photo?.source === 'upload' && (
        <Section title="Stylize this photo">
          <SelectField label="Style" value={style} options={STYLIZE_STYLES} onChange={setStyle} />
          <p className="text-xs text-neutral-500">This photo will be sent to Google/OpenAI to redraw it.</p>
          <button type="button" className={button} disabled={busy !== null}
            onClick={() => void run('stylize', () => stylizePhoto(publicationId!, photo.id, style))}>
            {busy === 'stylize' ? 'Redrawing…' : 'Stylize this photo'}
          </button>
        </Section>
      )}
    </>
  )
}

/** "Add illustration" for an ad: draws an era-style illustration and sets it as the ad's image. */
export function AdImageTools({ ad }: { ad: Ad }) {
  const publicationId = useContentStore((s) => s.publicationId)
  const put = useContentStore((s) => s.put)
  const patch = useContentStore((s) => s.patch)
  const [prompt, setPrompt] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async () => {
    if (!publicationId || !prompt.trim()) return
    setBusy(true); setError(null)
    try {
      const created = await generateImage(publicationId, prompt, 'illustration')
      put('photo', created)
      patch('ad', ad.id, { imagePhotoId: created.id })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Section title="Illustration">
      <TextField label="Describe the illustration" rows={2} value={prompt} onChange={setPrompt} />
      <button type="button" className={button} disabled={busy || !prompt.trim()} onClick={() => void run()}>
        {busy ? 'Drawing…' : 'Add illustration'}
      </button>
      {ad.imagePhotoId && <p className="text-xs text-neutral-500">Illustration added.</p>}
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </Section>
  )
}
