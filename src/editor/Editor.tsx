'use client'

import { useEffect, useRef, useState } from 'react'
import type { ContentMap } from '@/domain/content'
import type { PublicationDoc } from '@/domain/types'
import { useContentStore } from './contentStore'
import { Inspector } from './inspector/Inspector'
import { Canvas } from './Canvas'
import { LayersPanel } from './LayersPanel'
import { PageRail } from './PageRail'
import { useEditorStore } from './store'
import { Toolbar } from './Toolbar'
import { useAutosave } from './useAutosave'
import { useKeyboard } from './useKeyboard'

export function Editor({ doc, revision, content }: { doc: PublicationDoc; revision: number; content: ContentMap }) {
  const load = useEditorStore((s) => s.load)
  const setContent = useContentStore((s) => s.setAll)
  const [ready, setReady] = useState(false)
  const loadedFor = useRef<string | null>(null)
  // Load the server copy once per visit (a doc left in memory from an earlier visit may be stale),
  // but never again while editing: a re-render with fresh props must not discard unsaved work.
  useEffect(() => {
    if (loadedFor.current === doc.id) return
    loadedFor.current = doc.id
    load(doc, revision)
    setContent(doc.id, content)
    setReady(true)
  }, [doc, revision, content, load, setContent])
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
          <Inspector />
          <LayersPanel />
        </aside>
      </div>
    </div>
  )
}
