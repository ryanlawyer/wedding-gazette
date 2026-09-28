'use client'

import { reorderBlockZ, updateBlock } from '@/domain/doc'
import { useEditorStore } from './store'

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
    <section className="flex flex-col gap-1 text-sm" aria-label="Layers">
      <h2 className="font-semibold">Layers</h2>
      {blocks.length === 0 && <p className="text-xs text-neutral-500">No blocks on this page.</p>}
      {blocks.map((b) => (
        <div key={b.id} className={`flex items-center gap-1 rounded border px-2 py-1 ${b.id === selectedBlockId ? 'bg-neutral-100' : ''}`}>
          <button type="button" className="flex-1 text-left" onClick={() => select(b.id)}>
            {b.kind}{b.locked ? ' (locked)' : ''}
          </button>
          <button type="button" aria-label={`Bring ${b.kind} forward`} onClick={() => apply((d) => reorderBlockZ(d, b.id, 'forward'))}>▲</button>
          <button type="button" aria-label={`Send ${b.kind} backward`} onClick={() => apply((d) => reorderBlockZ(d, b.id, 'backward'))}>▼</button>
          <button type="button" aria-label={b.locked ? `Unlock ${b.kind}` : `Lock ${b.kind}`}
            onClick={() => apply((d) => updateBlock(d, b.id, { locked: !b.locked }))}>
            {b.locked ? 'Unlock' : 'Lock'}
          </button>
        </div>
      ))}
    </section>
  )
}
