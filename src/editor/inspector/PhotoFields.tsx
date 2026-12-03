'use client'

import { useState } from 'react'
import { PHOTO_TREATMENTS, type Photo } from '@/domain/content'
import { dpiStatus, effectiveDpi } from '@/photos/dpi'
import { useContentStore } from '../contentStore'
import { SelectField, TextField } from './fields'

const DPI_TEXT = {
  ok: 'Sharp enough to print.',
  warn: 'Will print a little soft. Use a larger photo or a smaller box.',
  error: 'Too small to print well. Use a larger photo or a smaller box.',
}

/** Upload a photo file, then hand the new photo's id to the panel that wants to use it. */
export function PhotoUpload({ onUploaded }: { onUploaded: (photoId: string) => void }) {
  const uploadPhoto = useContentStore((s) => s.uploadPhoto)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const onFile = async (file: File | undefined) => {
    if (!file) return
    setBusy(true); setError(null)
    try { onUploaded((await uploadPhoto(file)).id) } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  return (
    <>
      <label className="flex cursor-pointer flex-col gap-0.5 field-label">
        Upload a photo (JPEG, PNG, WebP, or HEIC)
        <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,.heic" disabled={busy} onChange={(e) => onFile(e.target.files?.[0])} className="text-sm" />
      </label>
      {busy && <p className="text-xs text-muted" aria-live="polite">Uploading…</p>}
      {error && <p role="alert" className="text-xs text-bad">{error}</p>}
    </>
  )
}

/** The sharpness note for a photo printed to cover a widthIn x heightIn area. */
export function DpiNote({ photo, widthIn, heightIn }: { photo: Photo; widthIn: number; heightIn: number }) {
  const dpi = effectiveDpi(photo, widthIn, heightIn)
  const status = dpiStatus(dpi)
  return (
    <p className={`text-xs ${status === 'ok' ? 'text-muted' : status === 'warn' ? 'text-warn' : 'text-bad'}`}>
      {dpi} dpi at this size. {DPI_TEXT[status]}
    </p>
  )
}

/** Look, Caption and Credit: the photo's own fields, edited in place. */
export function PhotoTextFields({ photo }: { photo: Photo }) {
  const patch = useContentStore((s) => s.patch)
  return (
    <>
      <SelectField label="Look" value={photo.treatment} options={PHOTO_TREATMENTS} onChange={(v) => patch('photo', photo.id, { treatment: v })} />
      <TextField label="Caption" rows={2} value={photo.caption} onChange={(v) => patch('photo', photo.id, { caption: v })} />
      <TextField label="Credit" value={photo.credit} onChange={(v) => patch('photo', photo.id, { credit: v })} />
    </>
  )
}
