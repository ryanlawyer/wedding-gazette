'use client'

import type { ReactNode } from 'react'
import type { ContentMap } from '@/domain/content'
import type { Page, PublicationDoc } from '@/domain/types'
import { SCREEN_DPI } from '@/domain/units'
import { type PrintFormat, VENDOR_MARGIN_IN, vendorScale } from '@/export/printFormat'
import { PageSurface } from './PageSurface'
import { PageView } from './PageView'
import { editorPhotoSrc } from './photoSrc'
import { RenderProvider } from './RenderContext'

/**
 * Every page at true size, one per printed sheet. Rendered by Chromium for the PDF.
 * press: trim + bleed sheets. vendor: trim-size sheets, the page shrunk to sit inside the vendor margin.
 */
export function PrintDocument({ doc, content, format = 'press' }: { doc: PublicationDoc; content: ContentMap; format?: PrintFormat }) {
  const vendor = format === 'vendor'
  const sheetW = vendor ? doc.pageWidthIn : doc.pageWidthIn + doc.bleedIn * 2
  const sheetH = vendor ? doc.pageHeightIn : doc.pageHeightIn + doc.bleedIn * 2
  // Sheets break only between each other: a break after the last one adds a blank page,
  // and the vendor needs a multiple of 4.
  const surface = (page: Page) => (
    <PageSurface widthIn={doc.pageWidthIn} heightIn={doc.pageHeightIn} bleedIn={doc.bleedIn} safeIn={doc.safeIn}
      scale={SCREEN_DPI} theme={doc.theme} background={page.background}>
      <PageView page={page} scale={SCREEN_DPI} />
    </PageSurface>
  )
  return (
    <RenderProvider value={{ doc, content, mode: 'print', photoSrc: editorPhotoSrc(doc.id) }}>
      <style>{`@page { size: ${sheetW}in ${sheetH}in; margin: 0 } html, body { margin: 0; padding: 0; background: #fff }`}</style>
      {doc.pages.map((page, i) => (
        <section key={page.id} className="gz-sheet" data-page={page.index + 1} data-format={format}
          style={{ position: 'relative', width: `${sheetW}in`, height: `${sheetH}in`, padding: vendor ? 0 : `${doc.bleedIn}in`, background: '#fff', breakAfter: i < doc.pages.length - 1 ? 'page' : 'auto', overflow: 'hidden', boxSizing: 'border-box' }}>
          {vendor ? <VendorFit doc={doc}>{surface(page)}</VendorFit> : surface(page)}
        </section>
      ))}
    </RenderProvider>
  )
}

/**
 * Shrink the trim-size page about its center so its safe area fits inside the vendor margin, and clip
 * at the margin so the white border stays clean. Nothing outside the trim (the bleed) is drawn.
 */
function VendorFit({ doc, children }: { doc: PublicationDoc; children: ReactNode }) {
  const m = VENDOR_MARGIN_IN
  const k = vendorScale(doc)
  return (
    <div data-testid="vendor-margin" style={{ position: 'absolute', inset: `${m}in`, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: `${-m}in`, top: `${-m}in`, width: `${doc.pageWidthIn}in`, height: `${doc.pageHeightIn}in`,
        transform: `scale(${k})`, transformOrigin: 'center center' }}>
        {children}
      </div>
    </div>
  )
}
