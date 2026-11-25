'use client'

import { useEffect, useLayoutEffect, useRef } from 'react'

/**
 * A bottom sheet under the page in the phone editor. It is not modal: the page above shrinks but stays visible
 * and usable, so a change made in the sheet shows on the page at once. Close, or Escape outside a field, dismisses it.
 * A closed sheet stays mounted but hidden, so half-typed notes and the chosen tab survive closing it.
 * Opening moves focus into the sheet; closing returns it to `trigger` (its tool) unless focus already left the sheet.
 */
export function Sheet({ title, open, onClose, trigger, children }: {
  title: string; open: boolean; onClose: () => void; trigger?: () => HTMLElement | null; children: React.ReactNode
}) {
  const ref = useRef<HTMLElement>(null)
  const wasOpen = useRef(open)
  useLayoutEffect(() => {
    if (open === wasOpen.current) return
    wasOpen.current = open
    const active = document.activeElement
    if (open) ref.current?.focus()
    else if (!active || active === document.body || ref.current?.contains(active)) trigger?.()?.focus()
  }, [open, trigger])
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
    <section ref={ref} role="dialog" aria-label={title} hidden={!open} tabIndex={-1}
      className="flex max-h-[min(55dvh,calc(100dvh-15rem))] shrink-0 outline-none flex-col rounded-t-xl border-t border-ink bg-panel shadow-card">
      <div className="flex shrink-0 items-center justify-between border-b border-rule px-4 py-2">
        <h2 className="font-title text-lg font-semibold">{title}</h2>
        <button type="button" className="btn min-h-10! px-4!" onClick={onClose}>Close</button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-6 pt-3">{children}</div>
    </section>
  )
}
