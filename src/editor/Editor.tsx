'use client'

import { useEffect } from 'react'
import type { PublicationDoc } from '@/domain/types'
import { Canvas } from './Canvas'
import { LayersPanel } from './LayersPanel'
import { PageRail } from './PageRail'
import { useEditorStore } from './store'
import { Toolbar } from './Toolbar'
import { useAutosave } from './useAutosave'
import { useKeyboard } from './useKeyboard'

export function Editor({ doc }: { doc: PublicationDoc }) {
  const load = useEditorStore((s) => s.load)
  const loadedId = useEditorStore((s) => s.doc?.id)
  useEffect(() => { if (loadedId !== doc.id) load(doc) }, [doc, loadedId, load])
  useKeyboard()
  useAutosave()
  if (loadedId !== doc.id) return null
  return (
    <div className="flex h-screen flex-col">
      <Toolbar />
      <div className="flex min-h-0 flex-1">
        <PageRail />
        <Canvas />
        <aside className="flex w-72 shrink-0 flex-col gap-4 overflow-y-auto border-l bg-white p-3">
          <LayersPanel />
        </aside>
      </div>
    </div>
  )
}
