'use client'

import type { ContentMap } from '@/domain/content'
import type { ContentItem } from '@/layout/schemas'

export async function callLayout<T>(action: 'plan' | 'fill' | 'generate' | 'polish' | 'rearrange', body: unknown): Promise<T> {
  const res = await fetch(`/api/layout/${action}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  })
  const json = (await res.json().catch(() => null)) as { success?: boolean; data?: T; error?: string } | null
  if (!res.ok || !json?.success) throw new Error(json?.error ?? 'The layout assistant is unavailable.')
  return json.data as T
}

const words = (text: string): number => text.split(/\s+/).filter(Boolean).length

/** What the model needs to choose content: ids, types, section kinds, headlines, word counts. No full text. */
export function contentItems(content: ContentMap, skip: ReadonlySet<string> = new Set()): ContentItem[] {
  const items: ContentItem[] = [
    ...Object.values(content.articles).map((a) => ({ id: a.id, type: 'article' as const, sectionKind: a.sectionKind, headline: a.headline.slice(0, 300), words: words(a.body) })),
    ...Object.values(content.photos).map((p) => ({ id: p.id, type: 'photo' as const, headline: p.caption.slice(0, 300) })),
    ...Object.values(content.ads).map((a) => ({ id: a.id, type: 'ad' as const, headline: a.headline.slice(0, 300) })),
    ...Object.values(content.extras).map((e) => ({ id: e.id, type: 'extra' as const })),
    ...Object.values(content.crosswords).map((c) => ({ id: c.id, type: 'crossword' as const })),
  ]
  return items.filter((i) => !skip.has(i.id)).slice(0, 500)
}
