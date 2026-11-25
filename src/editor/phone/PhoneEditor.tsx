'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AddToPage } from '../AddToPage'
import { Canvas, fitPageZoom } from '../Canvas'
import { UndoRedo, ZoomSelect } from '../EditControls'
import { ExportShare } from '../ExportShare'
import { Inspector } from '../inspector/Inspector'
import { PageRail } from '../PageRail'
import { Photobook } from '../photobook/Photobook'
import { RemoteChangeNotice, SaveStatus } from '../SaveStatus'
import { useEditorStore } from '../store'
import { Sheet } from './Sheet'

type SheetId = 'pages' | 'add' | 'edit' | 'more'

const TOOLS: { id: SheetId; label: string; icon: string }[] = [
  { id: 'pages', label: 'Pages', icon: 'M3 2h7l3 3v9H3zM10 2v3h3' },
  { id: 'add', label: 'Add', icon: 'M8 2v12M2 8h12' },
  { id: 'edit', label: 'Edit', icon: 'M11 2l3 3-8 8H3v-3zM9.5 3.5l3 3' },
  { id: 'more', label: 'More', icon: 'M3 8h.01M8 8h.01M13 8h.01' },
]

function PageStepper() {
  const doc = useEditorStore((s) => s.doc)
  const currentPageId = useEditorStore((s) => s.currentPageId)
  const setCurrentPage = useEditorStore((s) => s.setCurrentPage)
  if (!doc) return null
  const at = doc.pages.findIndex((p) => p.id === currentPageId)
  const go = (i: number) => { const p = doc.pages[i]; if (p) setCurrentPage(p.id) }
  const step = 'btn min-h-10! w-11 px-0! text-base!'
  return (
    <div className="flex shrink-0 items-center justify-between gap-2 border-b border-rule bg-panel px-3 py-1.5">
      <button type="button" aria-label="Previous page" className={step} disabled={at <= 0} onClick={() => go(at - 1)}>‹</button>
      <span className="truncate font-plex text-[11px] uppercase text-table-ink" aria-live="polite">
        Page {at + 1} of {doc.pages.length}{doc.pages[at]?.name ? ` · ${doc.pages[at].name}` : ''}
      </span>
      <button type="button" aria-label="Next page" className={step} disabled={at >= doc.pages.length - 1} onClick={() => go(at + 1)}>›</button>
    </div>
  )
}

function MoreSheet({ onPhotobook }: { onPhotobook: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      <ZoomSelect fits={['width', 'page']} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn min-h-10!" onClick={onPhotobook}>Photobook</button>
        <Link href="/editor/settings" className="btn min-h-10! text-ink!">AI settings</Link>
      </div>
      <ExportShare />
    </div>
  )
}

/** The editor on a phone: the page fills the screen; pages, adding, the inspector and the rest live in bottom sheets. */
export function PhoneEditor({ remoteChanged = false }: { remoteChanged?: boolean }) {
  const title = useEditorStore((s) => s.doc?.title ?? '')
  const saveState = useEditorStore((s) => s.saveState)
  const selectedBlockId = useEditorStore((s) => s.selectedBlockId)
  const [sheet, setSheet] = useState<SheetId | null>(null)
  const [photobookOpen, setPhotobookOpen] = useState(false)
  const close = useCallback(() => setSheet(null), [])
  const toolRefs = useRef(new Map<SheetId, HTMLButtonElement>())
  const trigger = useCallback((id: SheetId) => () => toolRefs.current.get(id) ?? null, [])

  // Fit the page to the screen width on open and whenever the phone turns; the desktop default zoom is far too large.
  useEffect(() => {
    const fitWidth = () => {
      const { doc, setZoom } = useEditorStore.getState()
      const fit = doc ? fitPageZoom(doc, 'width') : null
      if (fit !== null) setZoom(fit)
    }
    fitWidth()
    if (typeof window.matchMedia !== 'function') return
    const turn = window.matchMedia('(orientation: portrait)')
    turn.addEventListener('change', fitWidth)
    return () => turn.removeEventListener('change', fitWidth)
  }, [])

  return (
    <div className="desk flex h-dvh flex-col overflow-hidden">
      <header className="double-rule relative z-[2] flex h-14 shrink-0 items-center gap-2 bg-panel px-2">
        <Link href="/editor" aria-label="Your papers" className="flex size-10 shrink-0 items-center justify-center text-lg text-ink! no-underline">&larr;</Link>
        <div className="flex min-w-0 flex-1 flex-col">
          <strong className="truncate font-title text-[16px] font-semibold leading-tight">{title}</strong>
          <SaveStatus compact />
        </div>
        <UndoRedo compact />
      </header>
      {remoteChanged && saveState !== 'conflict' && <RemoteChangeNotice className="m-2" />}
      <PageStepper />
      <Canvas compact />
      <Sheet title="Pages" open={sheet === 'pages'} onClose={close} trigger={trigger('pages')}><PageRail compact /></Sheet>
      <Sheet title="Add to page" open={sheet === 'add'} onClose={close} trigger={trigger('add')}><AddToPage onAdded={close} className="px-0" /></Sheet>
      <Sheet title="Edit" open={sheet === 'edit'} onClose={close} trigger={trigger('edit')}><Inspector /></Sheet>
      <Sheet title="More" open={sheet === 'more'} onClose={close} trigger={trigger('more')}>
        <MoreSheet onPhotobook={() => { close(); setPhotobookOpen(true) }} />
      </Sheet>
      <nav aria-label="Editor tools" className="grid shrink-0 grid-cols-4 border-t border-ink bg-panel pb-[env(safe-area-inset-bottom)]">
        {TOOLS.map((t) => {
          const active = sheet === t.id
          const hint = t.id === 'edit' && selectedBlockId && !active
          return (
            <button key={t.id} ref={(el) => { if (el) toolRefs.current.set(t.id, el) }} type="button" aria-pressed={active} onClick={() => setSheet(active ? null : t.id)}
              className={`relative flex h-14 flex-col items-center justify-center gap-0.5 text-xs ${active ? 'font-bold text-editor-red' : 'text-ink'}`}>
              <svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden><path d={t.icon} /></svg>
              {t.label}
              {hint && <span aria-hidden className="absolute right-[30%] top-2 size-2 rounded-full bg-editor-red" />}
            </button>
          )
        })}
      </nav>
      {photobookOpen && <Photobook onClose={() => setPhotobookOpen(false)} />}
    </div>
  )
}
