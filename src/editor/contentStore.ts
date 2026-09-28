'use client'

import { create } from 'zustand'
import {
  emptyContentMap, getContent, withContent, withoutContent, type ContentMap, type ContentOf,
} from '@/domain/content'
import type { CreatableType } from '@/domain/contentSchema'
import type { ContentType } from '@/domain/types'

export const PATCH_DELAY_MS = 800

type Status = 'idle' | 'saving' | 'error'

interface ContentState {
  publicationId: string | null
  content: ContentMap
  status: Status
  setAll: (publicationId: string, content: ContentMap) => void
  create: <T extends CreatableType>(type: T, input: Record<string, unknown>) => Promise<ContentOf<T>>
  patch: <T extends ContentType>(type: T, id: string, patch: Partial<ContentOf<T>>) => void
  remove: (type: ContentType, id: string) => Promise<void>
  uploadPhoto: (file: File) => Promise<ContentOf<'photo'>>
  /** Put a server-created item (e.g. an uploaded photo) into the map. */
  put: <T extends ContentType>(type: T, item: ContentOf<T>) => void
}

const pending = new Map<string, { timer: ReturnType<typeof setTimeout>; patch: Record<string, unknown> }>()

async function api<T>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const json = (await res.json().catch(() => null)) as { success?: boolean; data?: T; error?: string } | null
  if (!res.ok || !json?.success) throw new Error(json?.error ?? `Request failed (${res.status})`)
  return json.data as T
}

export const useContentStore = create<ContentState>()((set, get) => ({
  publicationId: null,
  content: emptyContentMap(),
  status: 'idle',

  setAll: (publicationId, content) => set({ publicationId, content, status: 'idle' }),

  create: async (type, input) => {
    const pub = get().publicationId
    const item = await api<ContentOf<typeof type>>(`/api/publications/${pub}/content/${type}`, 'POST', input)
    set((s) => ({ content: withContent(s.content, type, item) }))
    return item
  },

  put: (type, item) => set((s) => ({ content: withContent(s.content, type, item) })),

  patch: (type, id, patch) => {
    const current = getContent(get().content, type, id)
    if (!current) return
    set((s) => ({ content: withContent(s.content, type, { ...current, ...patch }) }))
    const key = `${type}:${id}`
    const prev = pending.get(key)
    if (prev) clearTimeout(prev.timer)
    const merged = { ...(prev?.patch ?? {}), ...patch }
    const timer = setTimeout(() => {
      pending.delete(key)
      set({ status: 'saving' })
      api(`/api/publications/${get().publicationId}/content/${type}/${id}`, 'PATCH', merged)
        .then(() => set({ status: 'idle' }))
        .catch(() => set({ status: 'error' }))
    }, PATCH_DELAY_MS)
    pending.set(key, { timer, patch: merged })
  },

  uploadPhoto: async (file) => {
    const form = new FormData()
    form.append('file', file)
    const res = await fetch(`/api/publications/${get().publicationId}/photos`, { method: 'POST', body: form })
    const json = (await res.json().catch(() => null)) as { success?: boolean; data?: ContentOf<'photo'>; error?: string } | null
    if (!res.ok || !json?.success || !json.data) throw new Error(json?.error ?? 'Upload failed.')
    const photo = json.data
    set((s) => ({ content: withContent(s.content, 'photo', photo) }))
    return photo
  },

  remove: async (type, id) => {
    await api(`/api/publications/${get().publicationId}/content/${type}/${id}`, 'DELETE')
    set((s) => ({ content: withoutContent(s.content, type, id) }))
  },
}))
