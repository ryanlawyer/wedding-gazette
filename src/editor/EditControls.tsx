'use client'

import { fitPageZoom, type FitMode } from './Canvas'
import { useEditorStore } from './store'

const ZOOMS = [0.25, 0.5, 0.75, 1, 1.5, 2]
const FIT_LABELS: Record<FitMode, string> = { page: 'Fit page', width: 'Fit width' }
const FIT_VALUES: Record<FitMode, string> = { page: 'fit', width: 'fit-width' }

const ICON_BTN = 'flex h-[30px] w-[34px] items-center justify-center rounded text-ink hover:bg-panel disabled:text-stone disabled:hover:bg-transparent'

/** `compact`: the phone bar, where the buttons are larger touch targets. */
export function UndoRedo({ compact = false }: { compact?: boolean }) {
  const undo = useEditorStore((s) => s.undo)
  const redo = useEditorStore((s) => s.redo)
  const canUndo = useEditorStore((s) => s.past.length > 0)
  const canRedo = useEditorStore((s) => s.future.length > 0)
  const btn = compact ? `${ICON_BTN} h-10! w-10!` : ICON_BTN
  return (
    <div className="flex shrink-0 items-center gap-1 rounded-md border border-rule bg-field p-[3px]">
      <button type="button" aria-label="Undo" onClick={undo} disabled={!canUndo} className={btn}>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden><path d="M5 3L2 6l3 3" /><path d="M2 6h7a4 4 0 010 8H7" /></svg>
      </button>
      <button type="button" aria-label="Redo" onClick={redo} disabled={!canRedo} className={btn}>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden><path d="M11 3l3 3-3 3" /><path d="M14 6H7a4 4 0 000 8h2" /></svg>
      </button>
    </div>
  )
}

/** Zoom presets plus one-shot fits: a fit picks a zoom now, and the select then shows that zoom as an extra option. */
export function ZoomSelect({ fits = ['page'], className = '' }: { fits?: FitMode[]; className?: string }) {
  const zoom = useEditorStore((s) => s.zoom)
  const setZoom = useEditorStore((s) => s.setZoom)
  const doc = useEditorStore((s) => s.doc)
  const change = (value: string) => {
    const fit = (Object.keys(FIT_VALUES) as FitMode[]).find((f) => FIT_VALUES[f] === value)
    const next = fit ? (doc ? fitPageZoom(doc, fit) : null) : Number(value)
    if (next !== null) setZoom(next)
  }
  return (
    <label className={`flex items-center gap-2 text-[13px] text-muted ${className}`}>Zoom
      <select aria-label="Zoom" value={String(zoom)} className="input h-8 min-h-8! w-auto! px-2! text-[13px]!"
        onChange={(e) => { change(e.target.value); e.currentTarget.blur() }}>
        {fits.map((f) => <option key={f} value={FIT_VALUES[f]}>{FIT_LABELS[f]}</option>)}
        {!ZOOMS.includes(zoom) && <option value={String(zoom)}>{Math.round(zoom * 100)}%</option>}
        {ZOOMS.map((z) => <option key={z} value={String(z)}>{Math.round(z * 100)}%</option>)}
      </select>
    </label>
  )
}
