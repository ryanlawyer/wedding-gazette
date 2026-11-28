'use client'

import { useEffect } from 'react'
import type { PublicationDoc } from '@/domain/types'
import { useContentStore } from './contentStore'
import { useEditorStore } from './store'

export type SaveResult = 'saved' | 'stale' | 'error' | 'conflict' | 'unauthorized'

/**
 * PUT the whole document with the revision it was based on.
 * - 409: another tab saved first; stop and ask the user to reload.
 * - 401: session expired; stop until they log in again.
 * - Edited while in flight: keep the new revision but stay dirty ('stale').
 * - The store switched to another paper meanwhile: touch nothing.
 * - A save is already in flight: send nothing. A second PUT would carry the same base revision and get a false 409;
 *   autosave sends any newer edits once the first one lands ('stale').
 */
export async function save(doc: PublicationDoc, fetchFn: typeof fetch = fetch, keepalive = false): Promise<SaveResult> {
  const store = useEditorStore.getState()
  if (store.saveState === 'saving') return 'stale'
  const sameDoc = () => useEditorStore.getState().doc?.id === doc.id
  store.markSaving()
  try {
    const res = await fetchFn(`/api/publications/${doc.id}/doc`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'x-base-revision': String(store.revision) },
      body: JSON.stringify(doc),
      keepalive,
    })
    if (!sameDoc()) return 'stale'
    if (res.status === 409) { store.markError('conflict'); return 'conflict' }
    if (res.status === 401) { store.markError('unauthorized'); return 'unauthorized' }
    if (!res.ok) { store.markError(); return 'error' }
    const body = (await res.json().catch(() => null)) as { data?: { revision?: number } } | null
    const revision = body?.data?.revision
    if (useEditorStore.getState().doc !== doc) {
      useEditorStore.setState({ revision: revision ?? useEditorStore.getState().revision })
      store.markIdle()
      return 'stale'
    }
    store.markSaved(revision)
    return 'saved'
  } catch {
    if (sameDoc()) store.markError()
    return 'error'
  }
}

export function useAutosave(delayMs = 1500, retryMs = 5000): void {
  const doc = useEditorStore((s) => s.doc)
  const dirty = useEditorStore((s) => s.dirty)
  const saveState = useEditorStore((s) => s.saveState)
  useEffect(() => {
    if (!doc || !dirty || saveState === 'saving' || saveState === 'conflict') return
    const wait = saveState === 'error' || saveState === 'unauthorized' ? retryMs : delayMs
    const timer = setTimeout(() => { void save(doc) }, wait)
    return () => clearTimeout(timer)
  }, [doc, dirty, saveState, delayMs, retryMs])

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (useEditorStore.getState().dirty || useContentStore.getState().hasPending()) {
        void useContentStore.getState().flush()
        e.preventDefault()
      }
    }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
      // Leaving the editor in-app (Papers link, Back) must not drop pending edits.
      void useContentStore.getState().flush()
      const s = useEditorStore.getState()
      if (s.doc && s.dirty && s.saveState !== 'saving' && s.saveState !== 'conflict') void save(s.doc, fetch, true)
    }
  }, [])
}
