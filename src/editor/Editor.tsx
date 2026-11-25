'use client'

import { useEffect, useRef, useState } from 'react'
import type { ContentMap } from '@/domain/content'
import type { PublicationDoc } from '@/domain/types'
import { useContentStore } from './contentStore'
import { Inspector } from './inspector/Inspector'
import { Canvas } from './Canvas'
import { PageRail } from './PageRail'
import { PhoneEditor } from './phone/PhoneEditor'
import { useIsPhone } from './phone/useIsPhone'
import { useEditorStore } from './store'
import { Toolbar } from './Toolbar'
import { useAutosave } from './useAutosave'
import { useKeyboard } from './useKeyboard'
import { useRemoteChanges } from './useRemoteChanges'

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
  const remoteChanged = useRemoteChanges()
  const phone = useIsPhone()
  if (!ready) return null
  if (phone) return <PhoneEditor remoteChanged={remoteChanged} />
  return (
    <div className="desk flex h-screen flex-col overflow-hidden">
      <Toolbar remoteChanged={remoteChanged} />
      <div className="flex min-h-0 flex-1">
        <PageRail />
        <Canvas />
        <aside aria-label="Inspector" className="flex w-[328px] shrink-0 flex-col overflow-hidden border-l border-rule bg-panel">
          <Inspector />
        </aside>
      </div>
    </div>
  )
}
