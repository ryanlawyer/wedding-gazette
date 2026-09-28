'use client'

import { useEffect } from 'react'
import type { PublicationDoc } from '@/domain/types'
import { useEditorStore } from './store'

export type SaveResult = 'saved' | 'stale' | 'error'

/**
 * PUT the whole document. If the user edited while the request was in flight,
 * the newer doc is still unsaved: report 'stale' and leave it dirty so the
 * autosave effect schedules another save.
 */
export async function save(doc: PublicationDoc, fetchFn: typeof fetch = fetch): Promise<SaveResult> {
  const { markSaving, markSaved, markError, markIdle } = useEditorStore.getState()
  markSaving()
  try {
    const res = await fetchFn(`/api/publications/${doc.id}/doc`, {
      method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(doc),
    })
    if (!res.ok) { markError(); return 'error' }
    if (useEditorStore.getState().doc !== doc) { markIdle(); return 'stale' }
    markSaved()
    return 'saved'
  } catch {
    markError()
    return 'error'
  }
}

export function useAutosave(delayMs = 1500, retryMs = 5000): void {
  const doc = useEditorStore((s) => s.doc)
  const dirty = useEditorStore((s) => s.dirty)
  const saveState = useEditorStore((s) => s.saveState)
  useEffect(() => {
    if (!doc || !dirty || saveState === 'saving') return
    const timer = setTimeout(() => { void save(doc) }, saveState === 'error' ? retryMs : delayMs)
    return () => clearTimeout(timer)
  }, [doc, dirty, saveState, delayMs, retryMs])

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (useEditorStore.getState().dirty) e.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])
}
