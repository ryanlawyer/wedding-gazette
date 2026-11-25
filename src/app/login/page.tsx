'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { type FormEvent, Suspense, useState } from 'react'
import { safeNext } from '@/lib/safeNext'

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
    <form onSubmit={submit} className="flex w-[420px] max-w-full flex-col gap-5 border border-ink bg-panel px-6 pb-10 pt-9 sm:px-10 shadow-card">
      <div className="double-rule flex flex-col items-center gap-1.5 pb-3.5">
        <h1 className="font-title text-[40px] font-bold leading-none tracking-tight">The Gazette</h1>
        <span className="eyebrow tracking-[0.14em]">Editor&rsquo;s desk &middot; Staff only</span>
      </div>
      <label htmlFor="passphrase" className="flex flex-col gap-1.5 field-label">Editor passphrase
        <input id="passphrase" type="password" value={passphrase} onChange={(e) => setPassphrase(e.target.value)}
          className="input min-h-11! px-3! text-base! font-normal" autoComplete="current-password" autoFocus />
      </label>
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
      <button type="submit" disabled={busy || !passphrase} className="btn btn-primary min-h-[46px]! text-[15px]!">
        {busy ? 'Checking…' : 'Enter the newsroom'}
      </button>
      <p className="text-center text-xs leading-normal text-muted">Guests don&rsquo;t need this. They read the paper at its share link.</p>
    </form>
  )
}

export default function LoginPage() {
  return (
    <main className="desk flex min-h-screen items-center justify-center p-4">
      <Suspense><LoginForm /></Suspense>
    </main>
  )
}
