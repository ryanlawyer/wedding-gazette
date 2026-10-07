'use client'

import { useRef, useState } from 'react'
import { useContentStore } from '../contentStore'

export interface UploadItem { id: number; name: string; status: 'pending' | 'uploading' | 'done' | 'failed'; error?: string }

/** Uploads files one at a time through the store's existing uploadPhoto; a failed file does not stop the rest. */
export function useUploadQueue() {
  const uploadPhoto = useContentStore((s) => s.uploadPhoto)
  const [items, setItems] = useState<UploadItem[]>([])
  const nextId = useRef(1)
  const chain = useRef<Promise<void>>(Promise.resolve())

  const setStatus = (id: number, change: Partial<UploadItem>) =>
    setItems((all) => all.map((it) => (it.id === id ? { ...it, ...change } : it)))

  const add = (files: File[]) => {
    for (const file of files) {
      const id = nextId.current++
      setItems((all) => [...all, { id, name: file.name, status: 'pending' }])
      chain.current = chain.current.then(async () => {
        setStatus(id, { status: 'uploading' })
        try { await uploadPhoto(file); setStatus(id, { status: 'done' }) } catch (e) { setStatus(id, { status: 'failed', error: (e as Error).message }) }
      })
    }
  }

  return { items, add }
}
