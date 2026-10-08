'use client'

import { useEffect, useState } from 'react'
import { useEditorStore } from './store'

export const REMOTE_POLL_MS = 15_000

/**
 * Tells the desk when the saved paper is newer than the one it is working from (for example
 * Claude edited it through the connector). It never reloads anything; the toolbar offers a button.
 *
 * Own saves can't trip it: the poll result is compared with the store's revision when the response
 * arrives (not when the poll started), and a response that lands while a save is in flight is dropped.
 */
export function useRemoteChanges(pollMs = REMOTE_POLL_MS): boolean {
  const docId = useEditorStore((s) => s.doc?.id)
  const revision = useEditorStore((s) => s.revision)
  const [remote, setRemote] = useState<{ docId: string; revision: number } | null>(null)

  useEffect(() => {
    if (!docId) return
    let active = true
    let inFlight = false
    const poll = async () => {
      if (inFlight || document.visibilityState !== 'visible' || useEditorStore.getState().saveState === 'saving') return
      inFlight = true
      try {
        const res = await fetch(`/api/publications/${docId}/revision`, { cache: 'no-store' })
        if (!res.ok) return
        const body = (await res.json()) as { data?: { revision?: number } | null }
        const saved = body.data?.revision
        const s = useEditorStore.getState()
        if (!active || typeof saved !== 'number' || s.saveState === 'saving' || s.doc?.id !== docId) return
        if (saved > s.revision) setRemote({ docId, revision: saved })
      } catch {
        // Offline or a hiccup: the next poll tries again.
      } finally {
        inFlight = false
      }
    }
    const timer = setInterval(() => { void poll() }, pollMs)
    const onFocus = () => { void poll() }
    window.addEventListener('focus', onFocus)
    return () => {
      active = false
      clearInterval(timer)
      window.removeEventListener('focus', onFocus)
    }
  }, [docId, pollMs])

  // Derived, so a save or reload that catches the editor up clears the notice by itself.
  return remote !== null && remote.docId === docId && remote.revision > revision
}
