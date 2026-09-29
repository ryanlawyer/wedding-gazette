'use client'

import { reorderBlockZ, updateBlock } from '@/domain/doc'
import { useEditorStore } from './store'

const STEP = 'flex size-7 items-center justify-center rounded text-xs text-ink hover:bg-panel'

export function LayersPanel() {
  const doc = useEditorStore((s) => s.doc)
  const currentPageId = useEditorStore((s) => s.currentPageId)
  const selectedBlockId = useEditorStore((s) => s.selectedBlockId)
  const select = useEditorStore((s) => s.select)
  const apply = useEditorStore((s) => s.apply)
  const page = doc?.pages.find((p) => p.id === currentPageId)
  if (!page) return null
  const blocks = [...page.blocks].sort((a, b) => b.z - a.z)

  return (
    <section className="flex flex-col gap-2 text-sm" aria-label="Layers">
      <p className="text-xs text-muted">Top of the stack first.</p>
      {blocks.length === 0 && <p className="text-xs text-muted">No blocks on this page.</p>}
      {blocks.map((b) => (
        <div key={b.id} className={`flex items-center gap-1 rounded-md border bg-field px-2 py-1 ${b.id === selectedBlockId ? 'border-editor-red' : 'border-rule'}`}>
          <button type="button" className="min-h-7 flex-1 cursor-pointer text-left capitalize" aria-current={b.id === selectedBlockId ? 'true' : undefined} onClick={() => select(b.id)}>
            {b.kind}{b.locked ? ' (locked)' : ''}
          </button>
          <button type="button" className={STEP} aria-label={`Bring ${b.kind} forward`} onClick={() => apply((d) => reorderBlockZ(d, b.id, 'forward'))}>▲</button>
          <button type="button" className={STEP} aria-label={`Send ${b.kind} backward`} onClick={() => apply((d) => reorderBlockZ(d, b.id, 'backward'))}>▼</button>
          <button type="button" className="rounded px-2 py-1 text-xs text-ink underline hover:bg-panel" aria-label={b.locked ? `Unlock ${b.kind}` : `Lock ${b.kind}`}
            onClick={() => apply((d) => updateBlock(d, b.id, { locked: !b.locked }))}>
            {b.locked ? 'Unlock' : 'Lock'}
          </button>
        </div>
      ))}
    </section>
  )
}
