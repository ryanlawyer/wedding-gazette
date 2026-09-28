'use client'

import { useRouter } from 'next/navigation'
import { type FormEvent, useState } from 'react'

export function NewPaperForm() {
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const res = await fetch('/api/publications', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title }),
      })
      const body = (await res.json()) as { success: boolean; data: { id: string } | null; error: string | null }
      if (!body.success || !body.data) return setError(body.error ?? 'Could not create the paper.')
      router.push(`/editor/${body.data.id}`)
    } catch {
      setError('Could not reach the server. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <input aria-label="Paper title" value={title} onChange={(e) => setTitle(e.target.value)}
        placeholder="Ryan & Nicole's wedding" className="min-w-64 flex-1 rounded border px-3 py-2" />
      <button type="submit" disabled={busy || !title.trim()} className="rounded bg-black px-3 py-2 text-white disabled:opacity-50">
        {busy ? 'Creating…' : 'New paper'}
      </button>
      {error && <p role="alert" className="w-full text-sm text-red-700">{error}</p>}
    </form>
  )
}
