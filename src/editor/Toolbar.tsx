'use client'

import Link from 'next/link'
import { addBlock, newBlock } from '@/domain/doc'
import { BLOCK_KINDS, type BlockKind } from '@/domain/types'
import { useContentStore } from './contentStore'
import { ExportShare } from './ExportShare'
import { PlanButton } from './layout/PlanButton'
import { useEditorStore, type SaveState } from './store'

const ZOOMS = [0.25, 0.5, 0.75, 1, 1.5, 2]

const saveLabel = (saveState: SaveState, dirty: boolean): string => {
  if (saveState === 'saving') return 'Saving…'
  if (saveState === 'error') return 'Save failed — retrying'
  if (saveState === 'conflict') return 'Changed in another tab — reload to continue'
  if (saveState === 'unauthorized') return 'Session expired — log in again to keep saving'
  return dirty ? 'Unsaved changes' : 'Saved'
}

export function Toolbar() {
  const title = useEditorStore((s) => s.doc?.title ?? '')
  const currentPageId = useEditorStore((s) => s.currentPageId)
  const zoom = useEditorStore((s) => s.zoom)
  const setZoom = useEditorStore((s) => s.setZoom)
  const apply = useEditorStore((s) => s.apply)
  const select = useEditorStore((s) => s.select)
  const undo = useEditorStore((s) => s.undo)
  const redo = useEditorStore((s) => s.redo)
  const canUndo = useEditorStore((s) => s.past.length > 0)
  const canRedo = useEditorStore((s) => s.future.length > 0)
  const saveState = useEditorStore((s) => s.saveState)
  const dirty = useEditorStore((s) => s.dirty)
  const textStatus = useContentStore((s) => s.status)

  const add = (kind: BlockKind) => {
    if (!currentPageId) return
    const block = newBlock(kind)
    apply((d) => addBlock(d, currentPageId, block))
    select(block.id)
  }

  return (
    <header className="flex items-center gap-3 border-b bg-white px-3 py-2 text-sm">
      <Link href="/editor" className="text-neutral-500 hover:underline">Papers</Link>
      <Link href="/editor/settings" className="text-neutral-500 hover:underline">Settings</Link>
      <strong>{title}</strong>
      <span className="flex items-center gap-1">Add block
        <select aria-label="Add block" value="" className="rounded border px-1"
          onChange={(e) => { if (e.target.value) add(e.target.value as BlockKind); e.currentTarget.blur() }}>
          <option value="">Choose…</option>
          {BLOCK_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
      </span>
      <span className="flex items-center gap-1">Zoom
        <select aria-label="Zoom" value={String(zoom)} className="rounded border px-1" onChange={(e) => { setZoom(Number(e.target.value)); e.currentTarget.blur() }}>
          {ZOOMS.map((z) => <option key={z} value={String(z)}>{Math.round(z * 100)}%</option>)}
        </select>
      </span>
      <PlanButton />
      <button type="button" onClick={undo} disabled={!canUndo} className="rounded border px-2 disabled:opacity-40">Undo</button>
      <button type="button" onClick={redo} disabled={!canRedo} className="rounded border px-2 disabled:opacity-40">Redo</button>
      <span className="ml-auto text-xs text-neutral-600" data-testid="save-state" aria-live="polite">{textStatus === 'error' ? 'Text not saved — retrying' : saveLabel(saveState, dirty)}</span>
      {saveState === 'conflict' && <button type="button" className="rounded border px-2" onClick={() => window.location.reload()}>Reload</button>}
      {saveState === 'unauthorized' && <a className="rounded border px-2" href="/login" target="_blank" rel="noreferrer">Log in</a>}
      <ExportShare />
    </header>
  )
}
