'use client'

import { useMemo, useState } from 'react'
import { findBlock, updateBlock } from '@/domain/doc'
import { editorPhotoSrc } from '@/renderer/photoSrc'
import { useContentStore } from '../contentStore'
import { useEditorStore } from '../store'
import { DialogShell } from '../ui/DialogShell'
import { PhotoCard } from './PhotoCard'
import { usedPhotoIds } from './usedPhotos'
import { useUploadQueue } from './useUploadQueue'

const ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,.heic'

/** Every photo of the paper in one place: add many at once, caption them, put one in the selected box. */
export function Photobook({ onClose }: { onClose: () => void }) {
  const doc = useEditorStore((s) => s.doc)
  const selectedBlockId = useEditorStore((s) => s.selectedBlockId)
  const apply = useEditorStore((s) => s.apply)
  const photos = useContentStore((s) => s.content.photos)
  const content = useContentStore((s) => s.content)
  const publicationId = useContentStore((s) => s.publicationId)
  const { items, add } = useUploadQueue()
  const [dragging, setDragging] = useState(false)

  const used = useMemo(() => usedPhotoIds(doc, content), [doc, content])
  const selected = doc && selectedBlockId ? findBlock(doc, selectedBlockId)?.block : undefined
  const targetId = selected?.kind === 'photo' ? selected.id : null
  const thumb = editorPhotoSrc(publicationId ?? '')
  const list = Object.values(photos)

  const placeIn = (photoId: string) => {
    if (!targetId) return
    apply((d) => updateBlock(d, targetId, { content: { type: 'ref', contentType: 'photo', contentId: photoId } }))
  }

  return (
    <DialogShell title="Photobook">
      <label
        className={`flex cursor-pointer flex-col items-center gap-1 rounded-md border border-dashed p-4 text-center ${dragging ? 'border-ink bg-field' : 'border-rule'}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); add(Array.from(e.dataTransfer.files)) }}
      >
        <span className="font-semibold text-ink">Drop photos here, or choose files</span>
        <span className="text-xs text-muted">JPEG, PNG, WebP or HEIC, up to 25 MB each</span>
        <input
          type="file" multiple accept={ACCEPT} aria-label="Add photos" className="text-xs"
          onChange={(e) => { add(Array.from(e.target.files ?? [])); e.target.value = '' }}
        />
      </label>

      {items.length > 0 && (
        <ul aria-label="Uploads" className="flex flex-col gap-0.5 text-xs">
          {items.map((it) => (
            <li key={it.id} className="flex justify-between gap-2">
              <span className="truncate">{it.name}</span>
              {it.status === 'failed'
                ? <span role="alert" className="text-bad">{it.error}</span>
                : <span className={it.status === 'done' ? 'text-ok' : 'text-muted'}>{it.status === 'done' ? 'Done' : it.status === 'uploading' ? 'Uploading…' : 'Waiting'}</span>}
            </li>
          ))}
        </ul>
      )}

      {!targetId && list.length > 0 && <p className="text-xs text-muted">Select a photo box on the page before opening the Photobook to put a photo in it.</p>}
      {list.length === 0
        ? <p className="text-muted">No photos yet.</p>
        : (
          <ul className="grid grid-cols-2 gap-2">
            {list.map((p) => (
              <PhotoCard key={p.id} photo={p} thumbSrc={thumb(p, 'thumb')} used={used.has(p.id)} canUse={!!targetId} onUse={() => placeIn(p.id)} />
            ))}
          </ul>
        )}

      <div className="flex justify-end"><button type="button" className="btn" onClick={onClose}>Close</button></div>
    </DialogShell>
  )
}
