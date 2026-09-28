'use client'

import type { TranscriptEntry } from '@/domain/content'

export async function callAi<T>(action: string, body: unknown): Promise<T> {
  const res = await fetch(`/api/ai/${action}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  })
  const json = (await res.json().catch(() => null)) as { success?: boolean; data?: T; error?: string } | null
  if (!res.ok || !json?.success) throw new Error(json?.error ?? 'The writing assistant is unavailable.')
  return json.data as T
}

export const entry = (role: TranscriptEntry['role'], kind: TranscriptEntry['kind'], text: string): TranscriptEntry =>
  ({ role, kind, text: text.slice(0, 20_000), at: new Date().toISOString() })
