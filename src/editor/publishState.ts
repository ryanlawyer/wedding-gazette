'use client'

import { useCallback, useEffect, useState } from 'react'

type Envelope = { success: boolean; data: { publishedAt: string | null } | null; error: string | null }

async function call(id: string, init?: RequestInit): Promise<string | null> {
  const res = await fetch(`/api/publications/${id}/publish`, { cache: 'no-store', ...init })
  const body = (await res.json().catch(() => null)) as Envelope | null
  if (!res.ok || !body?.success || !body.data) throw new Error(body?.error || 'Could not reach the server. Try again.')
  return body.data.publishedAt
}

export interface PublishState {
  /** ISO time the web edition went public, null when private, undefined while loading. */
  publishedAt: string | null | undefined
  busy: boolean
  error: string | null
  reload: () => Promise<void>
  setPublished: (published: boolean) => Promise<void>
}

/** The paper's web edition switch. A failed call keeps the old state and reports the error. */
export function usePublishState(id: string | undefined): PublishState {
  const [publishedAt, setPublishedAt] = useState<string | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = useCallback(async (init?: RequestInit) => {
    if (!id) return
    setBusy(true); setError(null)
    try { setPublishedAt(await call(id, init)) } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }, [id])

  const reload = useCallback(() => run(), [run])
  const setPublished = useCallback((published: boolean) => run({
    method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ published }),
  }), [run])

  useEffect(() => { void reload() }, [reload])
  return { publishedAt, busy, error, reload, setPublished }
}
