'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ContentMap } from '@/domain/content'
import type { PublicationDoc } from '@/domain/types'
import { SCREEN_DPI } from '@/domain/units'
import { PageSurface } from '@/renderer/PageSurface'
import { PageView } from '@/renderer/PageView'
import { readerPhotoSrc } from '@/renderer/photoSrc'
import { RenderProvider } from '@/renderer/RenderContext'

function useFitScale(pageWidthIn: number) {
  const ref = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(SCREEN_DPI * 0.5)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => setScale(Math.min(SCREEN_DPI, el.clientWidth / pageWidthIn))
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [pageWidthIn])
  return { ref, scale }
}

const SWIPE_PX = 50

/** Public, read-only edition: one page at a time, fitted to the screen. */
export function Flipbook({ doc, content }: { doc: PublicationDoc; content: ContentMap }) {
  const [index, setIndex] = useState(0)
  const { ref, scale } = useFitScale(doc.pageWidthIn)
  const last = doc.pages.length - 1
  const go = useCallback((d: number) => setIndex((i) => Math.min(last, Math.max(0, i + d))), [last])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])
  const page = doc.pages[index]
  // Swipe to turn: a one-finger, mostly horizontal move of at least SWIPE_PX. Vertical moves stay page scrolls;
  // two-finger touches (pinch) never turn.
  const touchStart = useRef<{ id: number; x: number; y: number } | null>(null)
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches.length === 1 ? e.touches[0] : undefined
    touchStart.current = t ? { id: t.identifier, x: t.clientX, y: t.clientY } : null
  }
  // A second finger anywhere on the screen (even outside the page) cancels the swipe.
  useEffect(() => {
    const onAnyTouch = (e: TouchEvent) => { if (e.touches.length > 1) touchStart.current = null }
    document.addEventListener('touchstart', onAnyTouch, { passive: true })
    return () => document.removeEventListener('touchstart', onAnyTouch)
  }, [])
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchStart.current
    const t = e.changedTouches[0]
    touchStart.current = null
    if (!start || !t || t.identifier !== start.id) return
    const dx = t.clientX - start.x
    const dy = t.clientY - start.y
    if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1)
  }

  return (
    <RenderProvider value={{ doc, content, mode: 'read', photoSrc: readerPhotoSrc(doc.slug) }}>
      <main className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-4">
        <nav className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <button type="button" onClick={() => go(-1)} disabled={index === 0} className="min-h-11 rounded border bg-white px-4 py-1 disabled:opacity-40">← Previous</button>
          <span aria-live="polite">Page {index + 1} of {doc.pages.length}</span>
          <button type="button" onClick={() => go(1)} disabled={index === last} className="min-h-11 rounded border bg-white px-4 py-1 disabled:opacity-40">Next →</button>
          <Link href={`/read/${doc.slug}/articles`} className="w-full text-center underline sm:w-auto">Read as articles</Link>
        </nav>
        <div ref={ref} data-testid="flipbook-page" className="w-full" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          <div className="mx-auto shadow" style={{ width: doc.pageWidthIn * scale }}>
            <PageSurface widthIn={doc.pageWidthIn} heightIn={doc.pageHeightIn} bleedIn={doc.bleedIn} safeIn={doc.safeIn} scale={scale} theme={doc.theme} background={page.background}>
              <PageView page={page} scale={scale} />
            </PageSurface>
          </div>
        </div>
      </main>
    </RenderProvider>
  )
}
