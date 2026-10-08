'use client'

import Link from 'next/link'
import { useState } from 'react'
import { AddToPage } from './AddToPage'
import { fitPageZoom } from './Canvas'
import { useContentStore } from './contentStore'
import { ExportShare } from './ExportShare'
import { Photobook } from './photobook/Photobook'
import { useEditorStore, type SaveState } from './store'

const ZOOMS = [0.25, 0.5, 0.75, 1, 1.5, 2]
const FIT = 'fit'

const saveLabel = (saveState: SaveState, dirty: boolean): string => {
  if (saveState === 'saving') return 'Saving…'
  if (saveState === 'error') return 'Save failed — retrying'
  if (saveState === 'conflict') return 'Changed in another tab — reload to continue'
  if (saveState === 'unauthorized') return 'Session expired — log in again to keep saving'
  return dirty ? 'Unsaved changes' : 'Saved'
}

const ICON_BTN = 'flex h-[30px] w-[34px] items-center justify-center rounded text-ink hover:bg-panel disabled:text-stone disabled:hover:bg-transparent'

export function Toolbar({ remoteChanged = false }: { remoteChanged?: boolean }) {
  const title = useEditorStore((s) => s.doc?.title ?? '')
  const zoom = useEditorStore((s) => s.zoom)
  const setZoom = useEditorStore((s) => s.setZoom)
  const doc = useEditorStore((s) => s.doc)
  const undo = useEditorStore((s) => s.undo)
  const redo = useEditorStore((s) => s.redo)
  const canUndo = useEditorStore((s) => s.past.length > 0)
  const canRedo = useEditorStore((s) => s.future.length > 0)
  const saveState = useEditorStore((s) => s.saveState)
  const dirty = useEditorStore((s) => s.dirty)
  const textStatus = useContentStore((s) => s.status)
  const [photobookOpen, setPhotobookOpen] = useState(false)
  const saved = textStatus !== 'error' && saveLabel(saveState, dirty) === 'Saved'

  // Fit page is a one-shot: it picks a zoom now, and the select then shows that zoom as an extra option.
  const changeZoom = (value: string) => {
    const next = value === FIT ? (doc ? fitPageZoom(doc) : null) : Number(value)
    if (next !== null) setZoom(next)
  }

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
        {remoteChanged && saveState !== 'conflict' && (
          <div role="status" data-testid="remote-change" className="flex max-w-[34rem] items-center gap-3 rounded border border-rule bg-field px-3 py-1 text-xs text-body">
            <span>
              This paper was changed elsewhere (for example by Claude). Reload to see the changes.
              {dirty && ' Reloading discards your unsaved edits.'}
            </span>
            <button type="button" className="btn shrink-0" onClick={() => window.location.reload()}>Reload to see changes</button>
          </div>
        )}
        <div className="flex items-center gap-1 rounded-md border border-rule bg-field p-[3px]">
          <button type="button" aria-label="Undo" onClick={undo} disabled={!canUndo} className={ICON_BTN}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden><path d="M5 3L2 6l3 3" /><path d="M2 6h7a4 4 0 010 8H7" /></svg>
          </button>
          <button type="button" aria-label="Redo" onClick={redo} disabled={!canRedo} className={ICON_BTN}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden><path d="M11 3l3 3-3 3" /><path d="M14 6H7a4 4 0 000 8h2" /></svg>
          </button>
        </div>
        <label className="flex items-center gap-2 text-[13px] text-muted">Zoom
          <select aria-label="Zoom" value={String(zoom)} className="input h-8 min-h-8! w-auto! px-2! text-[13px]!" onChange={(e) => { changeZoom(e.target.value); e.currentTarget.blur() }}>
            <option value={FIT}>Fit page</option>
            {!ZOOMS.includes(zoom) && <option value={String(zoom)}>{Math.round(zoom * 100)}%</option>}
            {ZOOMS.map((z) => <option key={z} value={String(z)}>{Math.round(z * 100)}%</option>)}
          </select>
        </label>
        <span className={`flex items-center gap-1.5 text-xs ${saved ? 'text-ok' : 'text-body'}`} data-testid="save-state" aria-live="polite">
          {saved && <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M2 6.5l2.5 2.5L10 3" /></svg>}
          {textStatus === 'error' ? 'Text not saved — retrying' : saveLabel(saveState, dirty)}
        </span>
        {saveState === 'conflict' && <button type="button" className="btn" onClick={() => window.location.reload()}>Reload</button>}
        {saveState === 'unauthorized' && <a className="btn" href="/login" target="_blank" rel="noreferrer">Log in</a>}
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
