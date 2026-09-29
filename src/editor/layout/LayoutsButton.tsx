'use client'

import { useState } from 'react'
import type { TemplateBlock } from '@/domain/templates'
import { useEditorStore } from '../store'
import { DialogShell } from '../ui/DialogShell'
import { applyLayoutToPage, requestLayouts, type Suggestions } from './layoutActions'

/** A scaled sketch of an arrangement: one labelled box per block. */
function Thumb({ blocks, widthIn, heightIn }: { blocks: TemplateBlock[]; widthIn: number; heightIn: number }) {
  return (
    <div className="relative w-32 border border-ink bg-field" style={{ aspectRatio: `${widthIn} / ${heightIn}` }}>
      {blocks.map((b, i) => (
        <div key={i} className="absolute overflow-hidden border border-stone bg-panel text-[8px] leading-none text-body"
          style={{ left: `${(b.xIn / widthIn) * 100}%`, top: `${(b.yIn / heightIn) * 100}%`, width: `${(b.wIn / widthIn) * 100}%`, height: `${(b.hIn / heightIn) * 100}%` }}>
          {b.kind}
        </div>
      ))}
    </div>
  )
}

/** Page rail entry point: asks for three new arrangements of this page and applies the one the editor picks. */
export function LayoutsButton() {
  const doc = useEditorStore((s) => s.doc)
  const [open, setOpen] = useState(false)
  const [layouts, setLayouts] = useState<Suggestions | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const ask = async () => {
    setOpen(true); setLayouts(null); setError(null); setBusy(true)
    try { setLayouts(await requestLayouts()) } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  const pick = (pageId: string, arrangement: TemplateBlock[]) => {
    if (!applyLayoutToPage(pageId, arrangement)) { setError('The page changed while you were looking. Try again.'); setLayouts(null); return }
    setOpen(false); setLayouts(null)
  }
  const close = () => { setOpen(false); setLayouts(null); setError(null) }

  return (
    <div className="flex flex-col gap-1">
      <button type="button" disabled={busy} className="btn btn-ink" onClick={ask}>New layouts</button>
      {open && doc && (
        <DialogShell title="New layouts">
            {busy && <p aria-live="polite">Arranging the page…</p>}
            {error && <p role="alert" className="text-bad">{error}</p>}
            {layouts && (
              <>
                <ul className="flex flex-wrap gap-3" aria-label="Suggested layouts">
                  {layouts.layouts.map((blocks, i) => (
                    <li key={i} className="flex flex-col items-center gap-1">
                      <Thumb blocks={blocks} widthIn={doc.pageWidthIn} heightIn={doc.pageHeightIn} />
                      <button type="button" className="btn" onClick={() => pick(layouts.pageId, blocks)}>Use layout {i + 1}</button>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-muted">Replaces this page&rsquo;s blocks and keeps its content. Undo brings the old layout back.</p>
              </>
            )}
            <div className="flex gap-2">
              {error && <button type="button" className="btn" onClick={ask}>Try again</button>}
              <button type="button" className="btn" onClick={close}>Cancel</button>
            </div>
        </DialogShell>
      )}
    </div>
  )
}
