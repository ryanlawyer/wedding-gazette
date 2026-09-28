'use client'

import { useEffect, useState } from 'react'
import type { PublicationDoc } from '@/domain/types'
import { Canvas } from './Canvas'
import { LayersPanel } from './LayersPanel'
import { PageRail } from './PageRail'
import { useEditorStore } from './store'
import { Toolbar } from './Toolbar'
import { useAutosave } from './useAutosave'
import { useKeyboard } from './useKeyboard'

export function Editor({ doc, revision }: { doc: PublicationDoc; revision: number }) {
  const load = useEditorStore((s) => s.load)
  const [ready, setReady] = useState(false)
  // Always start from the server copy; a doc left in memory from an earlier visit may be stale.
  useEffect(() => { load(doc, revision); setReady(true) }, [doc, revision, load])
  useKeyboard()
  useAutosave()
  if (!ready) return null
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
