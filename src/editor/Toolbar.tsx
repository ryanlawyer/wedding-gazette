'use client'

import Link from 'next/link'
import { useState } from 'react'
import { AddToPage } from './AddToPage'
import { UndoRedo, ZoomSelect } from './EditControls'
import { ExportShare } from './ExportShare'
import { Photobook } from './photobook/Photobook'
import { RemoteChangeNotice, SaveStatus } from './SaveStatus'
import { useEditorStore } from './store'

export function Toolbar({ remoteChanged = false }: { remoteChanged?: boolean }) {
  const title = useEditorStore((s) => s.doc?.title ?? '')
  const saveState = useEditorStore((s) => s.saveState)
  const [photobookOpen, setPhotobookOpen] = useState(false)

  return (
    <>
      <header className="double-rule relative z-[2] flex h-14 shrink-0 items-center gap-5 bg-panel px-5">
        <Link href="/editor" className="flex items-baseline gap-2 text-ink no-underline">
          <span className="font-title text-xl font-bold tracking-tight">The Gazette</span>
          <span className="eyebrow">Desk</span>
        </Link>
        <div className="h-7 w-px bg-rule" />
        <div className="flex min-w-0 flex-col gap-px">
          <span className="eyebrow tracking-[0.1em]">Now editing</span>
          <strong className="truncate font-title text-[17px] font-semibold">{title}</strong>
        </div>
        <div className="flex-1" />
        {remoteChanged && saveState !== 'conflict' && <RemoteChangeNotice className="max-w-[34rem]" />}
        <UndoRedo />
        <ZoomSelect />
        <SaveStatus />
        <button type="button" className="btn" onClick={() => setPhotobookOpen(true)}>Photobook</button>
        <Link href="/editor/settings" aria-label="AI settings" title="AI settings" className="flex size-8 items-center justify-center rounded text-ink hover:bg-field">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
            <circle cx="8" cy="8" r="2.2" /><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4" />
          </svg>
        </Link>
        <ExportShare />
      </header>
      <AddToPage />
      {photobookOpen && <Photobook onClose={() => setPhotobookOpen(false)} />}
    </>
  )
}
