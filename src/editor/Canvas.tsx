'use client'

import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import Moveable, {
  type OnDrag, type OnDragEnd, type OnResize, type OnResizeEnd, type OnRotate, type OnRotateEnd,
} from 'react-moveable'
import { findBlock, updateBlock } from '@/domain/doc'
import { PRESET_LABELS } from '@/domain/themes'
import type { PublicationDoc } from '@/domain/types'
import { GRID_IN, SCREEN_DPI, ZOOM_MAX, ZOOM_MIN } from '@/domain/units'
import { blockStyle } from '@/renderer/BlockView'
import { PageSurface } from '@/renderer/PageSurface'
import { PageView } from '@/renderer/PageView'
import { editorPhotoSrc } from '@/renderer/photoSrc'
import { RenderProvider } from '@/renderer/RenderContext'
import { useContentStore } from './contentStore'
import { commitDrag, commitResize, commitRotate, keepReachable } from './geometry'
import { useEditorStore } from './store'

export const CANVAS_ID = 'editor-canvas'
const CANVAS_PAD_PX = 64
/** Phones keep the page close to the screen edges. */
const COMPACT_PAD_PX = 12
/** The "Page N of M" strip and its gap above the page. */
const PAGE_STRIP_PX = 28

export type FitMode = 'page' | 'width'

/**
 * The zoom at which the whole page ('page') or its width ('width'), bleed included, fits the visible canvas;
 * null if the canvas is not on screen.
 */
export function fitPageZoom(doc: Pick<PublicationDoc, 'pageWidthIn' | 'pageHeightIn' | 'bleedIn'>, mode: FitMode = 'page'): number | null {
  const canvas = document.getElementById(CANVAS_ID)
  if (!canvas) return null
  const pad = canvas.style.padding ? parseFloat(canvas.style.padding) : CANVAS_PAD_PX
  const availW = canvas.clientWidth - 2 * pad
  const availH = canvas.clientHeight - 2 * pad - PAGE_STRIP_PX
  const byWidth = availW / ((doc.pageWidthIn + 2 * doc.bleedIn) * SCREEN_DPI)
  const fit = mode === 'width' ? byWidth : Math.min(byWidth, availH / ((doc.pageHeightIn + 2 * doc.bleedIn) * SCREEN_DPI))
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, fit))
}

const px = (v: string): number => parseFloat(v || '0')

const cssPx = (style: React.CSSProperties): Record<string, string> =>
  Object.fromEntries(['left', 'top', 'width', 'height', 'transform'].map((k) => {
    const v = style[k as keyof React.CSSProperties]
    return [k, typeof v === 'number' ? `${v}px` : String(v)]
  }))

function useMoveableTargets(selectedBlockId: string | null, deps: unknown[]) {
  const refs = useRef(new Map<string, HTMLDivElement>())
  const [target, setTarget] = useState<HTMLDivElement | null>(null)
  const [guides, setGuides] = useState<HTMLDivElement[]>([])
  const registerRef = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) refs.current.set(id, el)
    else refs.current.delete(id)
  }, [])
  useLayoutEffect(() => {
    setTarget(selectedBlockId ? refs.current.get(selectedBlockId) ?? null : null)
    setGuides([...refs.current.entries()].filter(([id]) => id !== selectedBlockId).map(([, el]) => el))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBlockId, ...deps])
  return { registerRef, target, guides }
}

/** `compact`: the phone layout's canvas, with a small margin and no page strip or guide legend (the phone bar shows the page). */
export function Canvas({ compact = false }: { compact?: boolean }) {
  const doc = useEditorStore((s) => s.doc)
  const currentPageId = useEditorStore((s) => s.currentPageId)
  const selectedBlockId = useEditorStore((s) => s.selectedBlockId)
  const zoom = useEditorStore((s) => s.zoom)
  const select = useEditorStore((s) => s.select)
  const apply = useEditorStore((s) => s.apply)
  const page = doc?.pages.find((p) => p.id === currentPageId)
  const { registerRef, target, guides } = useMoveableTargets(selectedBlockId, [page, zoom])
  const content = useContentStore((s) => s.content)
  const surfaceRef = useRef<HTMLDivElement>(null)
  const moveableRef = useRef<Moveable>(null)
  const sel = selectedBlockId && doc ? findBlock(doc, selectedBlockId)?.block : undefined
  const geometry = sel ? [sel.xIn, sel.yIn, sel.wIn, sel.hIn, sel.rotationDeg].join() : ''
  // Keyboard nudges, undo/redo and zoom move the block without a gesture; keep the handles on it.
  useLayoutEffect(() => { moveableRef.current?.updateRect() }, [geometry, zoom, target])
  // The press that selected a block carries on as that block's drag. Moveable only accepts it a frame after its handles mount, and only while the button is still down.
  const pendingDrag = useRef<MouseEvent | null>(null)
  const heldPress = useRef<MouseEvent | null>(null)
  useLayoutEffect(() => {
    const event = pendingDrag.current
    const moveable = moveableRef.current
    if (!event || !moveable || !target) return
    pendingDrag.current = null
    requestAnimationFrame(() => { if (heldPress.current === event) moveable.dragStart(event) })
  }, [target])

  if (!doc || !page) return null
  const scale = SCREEN_DPI * zoom
  const selected = selectedBlockId ? findBlock(doc, selectedBlockId)?.block : undefined

  // Write the stored geometry back onto the element: if the snapped result equals the old
  // value React sees no prop change and would leave the gesture's inline styles in place.
  const commit = (patch: Parameters<typeof updateBlock>[2]) => {
    if (!selectedBlockId) return
    apply((d) => updateBlock(d, selectedBlockId, patch))
    const saved = findBlock(useEditorStore.getState().doc!, selectedBlockId)?.block
    if (saved && target) Object.assign(target.style, cssPx(blockStyle(saved, scale)))
  }
  const onDrag = (e: OnDrag) => { e.target.style.left = `${e.left}px`; e.target.style.top = `${e.top}px` }
  const onDragEnd = (e: OnDragEnd) => {
    if (!e.isDrag || !selected) return
    const el = e.target as HTMLElement
    commit(keepReachable(commitDrag(px(el.style.left), px(el.style.top), scale), selected, doc))
  }
  // Capture runs before the block's own mousedown stops propagation: remember the press on an unselected, unlocked block.
  const rememberPress = (e: React.MouseEvent) => {
    const id = (e.target as HTMLElement).closest('[data-block-id]')?.getAttribute('data-block-id')
    const block = id && id !== selectedBlockId ? findBlock(doc, id)?.block : undefined
    pendingDrag.current = e.button === 0 && block && !block.locked ? e.nativeEvent : null
    heldPress.current = e.nativeEvent
    window.addEventListener('mouseup', () => { heldPress.current = null }, { once: true })
  }
  const onResize = (e: OnResize) => {
    e.target.style.width = `${e.width}px`
    e.target.style.height = `${e.height}px`
    e.target.style.left = `${e.drag.left}px`
    e.target.style.top = `${e.drag.top}px`
  }
  const onResizeEnd = (e: OnResizeEnd) => {
    if (!e.isDrag) return
    const el = e.target as HTMLElement
    commit(commitResize(px(el.style.width), px(el.style.height), px(el.style.left), px(el.style.top), scale))
  }
  const onRotate = (e: OnRotate) => { e.target.style.transform = `rotate(${e.rotation}deg)` }
  const onRotateEnd = (e: OnRotateEnd) => {
    if (!e.isDrag || !e.lastEvent) return
    commit({ rotationDeg: commitRotate(e.lastEvent.rotation) })
  }

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      <div id={CANVAS_ID} data-testid="canvas" className="light-table relative flex-1 overflow-auto" style={{ padding: compact ? COMPACT_PAD_PX : CANVAS_PAD_PX }}
        onMouseDown={(e) => { if (e.target === e.currentTarget) select(null) }}>
        <div className="mx-auto flex w-fit flex-col gap-2.5">
          {!compact && (
            <div className="flex justify-between font-plex text-[11px] uppercase text-table-ink" style={{ width: doc.pageWidthIn * scale }}>
              <span>Page {page.index + 1} of {doc.pages.length}</span>
              <span>{doc.pageWidthIn} × {doc.pageHeightIn} in &middot; {PRESET_LABELS[doc.theme.preset].name}</span>
            </div>
          )}
          <div ref={surfaceRef} className="relative inline-block shadow-sheet" onMouseDownCapture={rememberPress}
            onMouseDown={(e) => { if (e.target === e.currentTarget.firstChild) select(null) }}>
            <PageSurface widthIn={doc.pageWidthIn} heightIn={doc.pageHeightIn} bleedIn={doc.bleedIn} safeIn={doc.safeIn}
              scale={scale} theme={doc.theme} background={page.background} showGuides>
              <RenderProvider value={{ doc, content, mode: 'edit', photoSrc: editorPhotoSrc(doc.id) }}>
                <PageView page={page} scale={scale} selectedBlockId={selectedBlockId} onSelect={select} registerRef={registerRef} />
              </RenderProvider>
            </PageSurface>
            {target && selected && !selected.locked && (
              <Moveable
                ref={moveableRef}
                key={`${selectedBlockId}-${zoom}`}
                target={target}
                container={surfaceRef.current}
                className="desk-moveable"
                draggable resizable rotatable snappable
                origin={false}
                throttleRotate={0.5}
                snapThreshold={6}
                snapGridWidth={GRID_IN * scale}
                snapGridHeight={GRID_IN * scale}
                elementGuidelines={guides}
                verticalGuidelines={[(doc.pageWidthIn / 2) * scale]}
                horizontalGuidelines={[(doc.pageHeightIn / 2) * scale]}
                onDrag={onDrag} onDragEnd={onDragEnd}
                onResize={onResize} onResizeEnd={onResizeEnd}
                onRotate={onRotate} onRotateEnd={onRotateEnd}
              />
            )}
          </div>
        </div>
      </div>
      {!compact && <div className="pointer-events-none absolute bottom-2 right-2 rounded border border-rule bg-panel px-2 py-1 font-plex text-[11px] leading-snug text-table-ink">
        Red dashes = bleed edge<br />Blue dashes = safe area
      </div>}
    </div>
  )
}
