'use client'

import { useState } from 'react'
import type { Photo } from '@/domain/content'
import { useContentStore } from '../contentStore'

interface Props {
  photo: Photo
  thumbSrc: string
  used: boolean
  canUse: boolean
  onUse: () => void
}

/** One photo in the Photobook grid: thumbnail, Used/Unused, caption and credit, use and delete. */
export function PhotoCard({ photo, thumbSrc, used, canUse, onUse }: Props) {
  const patch = useContentStore((s) => s.patch)
  const flush = useContentStore((s) => s.flush)
  const remove = useContentStore((s) => s.remove)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const doDelete = async () => {
    setError(null)
    try { await flush(); await remove('photo', photo.id) } catch (e) { setError((e as Error).message); setConfirming(false) }
  }

  return (
    <li aria-label={`Photo: ${photo.caption || `${photo.widthPx}×${photo.heightPx}`}`} className="flex flex-col gap-1.5 rounded-md border border-rule bg-field p-2">
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={thumbSrc} alt="" className="h-28 w-full rounded-sm bg-panel object-cover" />
        <span className={`absolute left-1 top-1 rounded-sm px-1.5 py-px text-[11px] font-semibold ${used ? 'bg-ink text-panel' : 'bg-panel text-muted'}`}>{used ? 'Used' : 'Unused'}</span>
      </div>
      <input
        aria-label="Caption" placeholder="Caption" value={photo.caption} className="input text-xs!"
        onChange={(e) => patch('photo', photo.id, { caption: e.target.value })}
      />
      <input
        aria-label="Credit" placeholder="Credit" value={photo.credit} className="input text-xs!"
        onChange={(e) => patch('photo', photo.id, { credit: e.target.value })}
      />
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" className="btn btn-ink" disabled={!canUse} onClick={onUse}>Use in selected box</button>
        {confirming ? (
          <>
            <button type="button" className="btn btn-primary" onClick={doDelete}>Yes, delete</button>
            <button type="button" className="btn" onClick={() => setConfirming(false)}>Cancel</button>
          </>
        ) : (
          <button type="button" className="btn" disabled={used} onClick={() => setConfirming(true)}>Delete</button>
        )}
      </div>
      {used && <p className="text-xs text-muted">In use on a page. Take it out of its box to delete it.</p>}
      {error && <p role="alert" className="text-xs text-bad">{error}</p>}
    </li>
  )
}
