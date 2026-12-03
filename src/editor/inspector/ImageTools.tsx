'use client'

import { useState } from 'react'
import { STYLIZE_STYLES, type StylizeStyle } from '@/ai/images/styles'
import type { Ad, Photo } from '@/domain/content'
import type { Block } from '@/domain/types'
import { useContentStore } from '../contentStore'
import { Section, SelectField, TextField } from './fields'
import { useBlockEditing } from './useBlockEditing'
import { generateImage, stylizePhoto } from './imageClient'

const button = 'btn btn-primary self-start'

type Job = 'illustration' | 'cartoon' | 'stylize'

/** The uploaded photo a block's photo came from: itself if uploaded, or the upload a stylized photo was redrawn from. */
function originalUpload(photo: Photo | undefined, photos: Record<string, Photo>): Photo | undefined {
  if (!photo) return undefined
  if (photo.source === 'upload') return photo
  const source = photo.source === 'stylized' && photo.sourcePhotoId ? photos[photo.sourcePhotoId] : undefined
  return source?.source === 'upload' ? source : undefined
}

/**
 * Image generation and stylization for a photo block: draw a fresh illustration/cartoon, or redraw an uploaded photo.
 * By default it works on the block's own photo. A story's picture passes `target` to work on its inline photo instead.
 */
export function PhotoImageTools({ block, target }: { block: Block; target?: { photoId: string | null; use: (photoId: string) => void } }) {
  const editing = useBlockEditing(block)
  const photoId = target ? target.photoId : editing.refId('photo')
  const attach = (_type: 'photo', id: string) => (target ? target.use(id) : editing.attach('photo', id))
  const publicationId = useContentStore((s) => s.publicationId)
  const photos = useContentStore((s) => s.content.photos)
  const put = useContentStore((s) => s.put)
  const [prompt, setPrompt] = useState('')
  const [style, setStyle] = useState<StylizeStyle>('sketch')
  const [busy, setBusy] = useState<Job | null>(null)
  const [error, setError] = useState<{ job: Job; message: string } | null>(null)
  const photo = photoId ? photos[photoId] : undefined
  const original = originalUpload(photo, photos)

  const run = async (job: Job, fn: () => Promise<Photo>) => {
    if (!publicationId) return
    setBusy(job); setError(null)
    try {
      const created = await fn()
      put('photo', created)
      attach('photo', created.id)
    } catch (e) {
      setError({ job, message: (e as Error).message })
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
        {error && error.job !== 'stylize' && <p role="alert" className="text-xs text-bad">{error.message}</p>}
      </Section>
      {original && (
        <Section title="Stylize this photo">
          <SelectField label="Style" value={style} options={STYLIZE_STYLES} onChange={setStyle} />
          <p className="text-xs text-muted">This photo will be sent to Google/OpenAI to redraw it.</p>
          <button type="button" className={button} disabled={busy !== null}
            onClick={() => void run('stylize', () => stylizePhoto(publicationId!, original.id, style))}>
            {busy === 'stylize' ? 'Redrawing…' : 'Stylize this photo'}
          </button>
          {busy === 'stylize' && <p className="text-xs text-muted" aria-live="polite">Redrawing can take about 30 seconds. Please wait.</p>}
          {photo && photo.id !== original.id && (
            <button type="button" className="btn self-start" disabled={busy !== null} onClick={() => attach('photo', original.id)}>
              Use the original photo
            </button>
          )}
          {error?.job === 'stylize' && <p role="alert" className="text-xs text-bad">{error.message}</p>}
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
  const image = useContentStore((s) => (ad.imagePhotoId ? s.content.photos[ad.imagePhotoId] : undefined))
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
      {image && image.source !== 'upload' && <p className="text-xs text-muted">Illustration added.</p>}
      {error && <p role="alert" className="text-xs text-bad">{error}</p>}
    </Section>
  )
}
