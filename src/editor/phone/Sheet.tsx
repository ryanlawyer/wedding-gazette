'use client'

import { useEffect } from 'react'

/**
 * A bottom sheet over the lower part of the phone editor. It is not modal: the page above stays visible and
 * usable, so a change made in the sheet shows on the page at once. Escape or Close dismisses it.
 */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <section role="dialog" aria-label={title}
      className="absolute inset-x-0 bottom-0 z-30 flex max-h-[62dvh] flex-col rounded-t-xl border-t border-ink bg-panel shadow-card">
      <div className="flex shrink-0 items-center justify-between border-b border-rule px-4 py-2">
        <h2 className="font-title text-lg font-semibold">{title}</h2>
        <button type="button" className="btn min-h-10! px-4!" onClick={onClose}>Close</button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-6 pt-3">{children}</div>
    </section>
  )
}
