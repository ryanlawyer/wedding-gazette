import { create } from 'zustand'
import type { PublicationDoc } from '@/domain/types'
import { ZOOM_MAX, ZOOM_MIN } from '@/domain/units'

export const HISTORY_LIMIT = 100

export type SaveState = 'idle' | 'saving' | 'saved' | 'error' | 'conflict' | 'unauthorized'

export interface EditorState {
  doc: PublicationDoc | null
  currentPageId: string | null
  selectedBlockId: string | null
  zoom: number
  past: PublicationDoc[]
  future: PublicationDoc[]
  dirty: boolean
  saveState: SaveState
  /** Server revision the current doc is based on (optimistic concurrency). */
  revision: number
  load: (doc: PublicationDoc, revision?: number) => void
  apply: (fn: (doc: PublicationDoc) => PublicationDoc) => void
  undo: () => void
  redo: () => void
  canUndo: () => boolean
  canRedo: () => boolean
  select: (blockId: string | null) => void
  setCurrentPage: (pageId: string) => void
  setZoom: (zoom: number) => void
  markSaving: () => void
  markSaved: (revision?: number) => void
  markError: (state?: 'error' | 'conflict' | 'unauthorized') => void
  markIdle: () => void
}

const blockExists = (doc: PublicationDoc, id: string | null): boolean =>
  id !== null && doc.pages.some((p) => p.blocks.some((b) => b.id === id))

const resolvePage = (prev: PublicationDoc | null, next: PublicationDoc, currentId: string | null): string | null => {
  if (currentId && next.pages.some((p) => p.id === currentId)) return currentId
  const prevIndex = prev?.pages.findIndex((p) => p.id === currentId) ?? -1
  const idx = Math.min(Math.max(prevIndex, 0), next.pages.length - 1)
  return next.pages[idx]?.id ?? null
}

/** First page whose blocks differ between two docs (edits are immutable, so identity is enough). */
const changedPageId = (prev: PublicationDoc, next: PublicationDoc): string | null => {
  const before = new Map(prev.pages.map((p) => [p.id, p.blocks]))
  return next.pages.find((p) => before.has(p.id) && before.get(p.id) !== p.blocks)?.id ?? null
}

/** Selection and current page follow a doc swap (apply/undo/redo). Undo/redo also jump to the page they changed. */
const follow = (prev: PublicationDoc, next: PublicationDoc, s: EditorState, showChange = false) => {
  const resolved = resolvePage(prev, next, s.currentPageId)
  const changed = showChange ? changedPageId(prev, next) : null
  const current = next.pages.find((p) => p.id === resolved)
  const stays = !changed || !current || prev.pages.find((p) => p.id === resolved)?.blocks !== current.blocks
  return {
    currentPageId: stays ? resolved : changed,
    selectedBlockId: blockExists(next, s.selectedBlockId) ? s.selectedBlockId : null,
  }
}

export const useEditorStore = create<EditorState>()((set, get) => ({
  doc: null,
  currentPageId: null,
  selectedBlockId: null,
  zoom: 0.5,
  past: [],
  future: [],
  dirty: false,
  saveState: 'idle',
  revision: 0,

  load: (doc, revision = 0) => set({ doc, revision, currentPageId: doc.pages[0]?.id ?? null, selectedBlockId: null, past: [], future: [], dirty: false, saveState: 'idle' }),

  apply: (fn) => {
    const s = get()
    if (!s.doc) return
    const next = fn(s.doc)
    if (next === s.doc) return
    set({ doc: next, past: [...s.past.slice(-(HISTORY_LIMIT - 1)), s.doc], future: [], dirty: true, ...follow(s.doc, next, s) })
  },

  undo: () => {
    const s = get()
    if (!s.doc || s.past.length === 0) return
    const prev = s.past[s.past.length - 1]
    set({ doc: prev, past: s.past.slice(0, -1), future: [s.doc, ...s.future], dirty: true, ...follow(s.doc, prev, s, true) })
  },

  redo: () => {
    const s = get()
    if (!s.doc || s.future.length === 0) return
    const [next, ...rest] = s.future
    set({ doc: next, past: [...s.past, s.doc], future: rest, dirty: true, ...follow(s.doc, next, s, true) })
  },

  canUndo: () => get().past.length > 0,
  canRedo: () => get().future.length > 0,
  select: (blockId) => set({ selectedBlockId: blockId }),
  setCurrentPage: (pageId) => set({ currentPageId: pageId, selectedBlockId: null }),
  setZoom: (zoom) => set({ zoom: Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom)) }),
  markSaving: () => set({ saveState: 'saving' }),
  markSaved: (revision) => set((s) => ({ saveState: 'saved', dirty: false, revision: revision ?? s.revision })),
  markError: (state = 'error') => set({ saveState: state }),
  markIdle: () => set({ saveState: 'idle' }),
}))
