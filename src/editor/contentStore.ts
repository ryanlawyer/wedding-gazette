'use client'

import { create } from 'zustand'
import {
  emptyContentMap, getContent, withContent, withoutContent, type ContentMap, type ContentOf,
} from '@/domain/content'
import type { CreatableType } from '@/domain/contentSchema'
import type { ContentType } from '@/domain/types'

export const PATCH_DELAY_MS = 800
export const RETRY_MS = 5000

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
  /** Send every pending edit now (before export, leaving, or closing the tab). */
  flush: () => Promise<void>
  hasPending: () => boolean
  /** Put a server-created item (e.g. an uploaded photo) into the map. */
  put: <T extends ContentType>(type: T, item: ContentOf<T>) => void
}

interface Pending { url: string; patch: Record<string, unknown>; timer?: ReturnType<typeof setTimeout> }
const pending = new Map<string, Pending>()
const inflight = new Set<string>()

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

function schedule(key: string, delay: number): void {
  const entry = pending.get(key)
  if (!entry) return
  if (entry.timer) clearTimeout(entry.timer)
  entry.timer = setTimeout(() => { void send(key) }, delay)
}

/** One request per item at a time; failures keep the edit and retry; newer edits follow the one in flight. */
async function send(key: string, keepalive = false): Promise<void> {
  const entry = pending.get(key)
  if (!entry || inflight.has(key)) return
  if (entry.timer) clearTimeout(entry.timer)
  pending.delete(key)
  inflight.add(key)
  useContentStore.setState({ status: 'saving' })
  try {
    const res = await fetch(entry.url, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(entry.patch), keepalive })
    if (!res.ok) throw new Error()
    inflight.delete(key)
    if (pending.has(key)) schedule(key, 0)
    else if (inflight.size === 0 && pending.size === 0) useContentStore.setState({ status: 'idle' })
  } catch {
    inflight.delete(key)
    const newer = pending.get(key)
    pending.set(key, { url: entry.url, patch: { ...entry.patch, ...(newer?.patch ?? {}) } })
    useContentStore.setState({ status: 'error' })
    schedule(key, RETRY_MS)
  }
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
    const url = `/api/publications/${get().publicationId}/content/${type}/${id}`
    pending.set(key, { url, patch: { ...(prev?.patch ?? {}), ...patch }, timer: prev?.timer })
    schedule(key, PATCH_DELAY_MS)
  },

  flush: async () => {
    await Promise.all([...pending.keys()].map((key) => send(key, true)))
  },

  hasPending: () => pending.size > 0 || inflight.size > 0,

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
