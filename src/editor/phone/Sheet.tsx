'use client'

import { useEffect } from 'react'

/**
 * A bottom sheet under the page in the phone editor. It is not modal: the page above shrinks but stays visible
 * and usable, so a change made in the sheet shows on the page at once. Close, or Escape outside a field, dismisses it.
 * A closed sheet stays mounted but hidden, so half-typed notes and the chosen tab survive closing it.
 */
export function Sheet({ title, open, onClose, children }: { title: string; open: boolean; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"]')
      if (e.key === 'Escape' && !typing) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  return (
    <section role="dialog" aria-label={title} hidden={!open}
      className="flex max-h-[55dvh] shrink-0 flex-col rounded-t-xl border-t border-ink bg-panel shadow-card">
      <div className="flex shrink-0 items-center justify-between border-b border-rule px-4 py-2">
        <h2 className="font-title text-lg font-semibold">{title}</h2>
        <button type="button" className="btn min-h-10! px-4!" onClick={onClose}>Close</button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-6 pt-3">{children}</div>
    </section>
  )
}
