'use client'

import { useState } from 'react'
import { PHOTO_TREATMENTS } from '@/domain/content'
import type { Block } from '@/domain/types'
import { dpiStatus, effectiveDpi } from '@/photos/dpi'
import { useContentStore } from '../contentStore'
import { Section, SelectField, TextField } from './fields'
import { PhotoImageTools } from './ImageTools'
import { useBlockEditing } from './useBlockEditing'

const DPI_TEXT = {
  ok: 'Sharp enough to print.',
  warn: 'Will print a little soft. Use a larger photo or a smaller box.',
  error: 'Too small to print well. Use a larger photo or a smaller box.',
}

export function PhotoPanel({ block }: { block: Block }) {
  const { attach, setStyle, refId } = useBlockEditing(block)
  const photos = useContentStore((s) => s.content.photos)
  const patch = useContentStore((s) => s.patch)
  const uploadPhoto = useContentStore((s) => s.uploadPhoto)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const photo = refId('photo') ? photos[refId('photo')!] : undefined
  const options = [{ value: '', label: 'Choose a photo…' }, ...Object.values(photos).map((p) => ({ value: p.id, label: p.caption || `Photo ${p.widthPx}×${p.heightPx}` }))]
  const dpi = photo ? effectiveDpi(photo, block.wIn, block.hIn) : 0
  const status = dpiStatus(dpi)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setBusy(true); setError(null)
    try { attach('photo', (await uploadPhoto(file)).id) } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }

  return (
    <>
    <Section title="Photo">
      <label className="flex cursor-pointer flex-col gap-0.5 text-xs font-medium text-neutral-600">
        Upload a photo (JPEG, PNG, WebP, or HEIC)
        <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,.heic" disabled={busy} onChange={(e) => onFile(e.target.files?.[0])} className="text-sm" />
      </label>
      {busy && <p className="text-xs text-neutral-500" aria-live="polite">Uploading…</p>}
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      <SelectField label="Use photo" value={photo?.id ?? ''} options={options} onChange={(v) => v && attach('photo', v)} />
      <SelectField label="Fit" value={String(block.style.fit ?? 'cover') as 'cover'} options={['cover', 'contain'] as const} onChange={(v) => setStyle('fit', v)} />
      {photo && (
        <>
          <p className={`text-xs ${status === 'ok' ? 'text-neutral-600' : status === 'warn' ? 'text-amber-800' : 'text-red-700'}`}>
            {dpi} dpi at this size. {DPI_TEXT[status]}
          </p>
          <SelectField label="Look" value={photo.treatment} options={PHOTO_TREATMENTS} onChange={(v) => patch('photo', photo.id, { treatment: v })} />
          <TextField label="Caption" rows={2} value={photo.caption} onChange={(v) => patch('photo', photo.id, { caption: v })} />
          <TextField label="Credit" value={photo.credit} onChange={(v) => patch('photo', photo.id, { credit: v })} />
        </>
      )}
    </Section>
    <PhotoImageTools block={block} />
    </>
  )
}
