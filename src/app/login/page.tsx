'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { type FormEvent, Suspense, useState } from 'react'

const safeNext = (next: string | null): string => (next && next.startsWith('/') && !next.startsWith('//') ? next : '/editor')

function LoginForm() {
  const router = useRouter()
  const params = useSearchParams()
  const [passphrase, setPassphrase] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ passphrase }),
      })
      const body = (await res.json()) as { success: boolean; error: string | null }
      if (!body.success) return setError(body.error ?? 'Login failed.')
      router.push(safeNext(params.get('next')))
    } catch {
      setError('Could not reach the server. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto mt-32 flex w-80 flex-col gap-3">
      <h1 className="text-xl font-semibold">Wedding Gazette</h1>
      <label className="text-sm" htmlFor="passphrase">Editor passphrase</label>
      <input id="passphrase" type="password" value={passphrase} onChange={(e) => setPassphrase(e.target.value)}
        className="rounded border px-3 py-2" autoFocus />
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={busy || !passphrase} className="rounded bg-black px-3 py-2 text-white disabled:opacity-50">
        {busy ? 'Checking…' : 'Enter'}
      </button>
    </form>
  )
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>
}
