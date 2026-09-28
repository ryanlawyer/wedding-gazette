'use client'

import type { ContentMap } from '@/domain/content'
import type { PublicationDoc } from '@/domain/types'
import { SCREEN_DPI } from '@/domain/units'
import { PageSurface } from './PageSurface'
import { PageView } from './PageView'
import { editorPhotoSrc } from './photoSrc'
import { RenderProvider } from './RenderContext'

/** Every page at true size with bleed, one per printed sheet. Rendered by Chromium for the PDF. */
export function PrintDocument({ doc, content }: { doc: PublicationDoc; content: ContentMap }) {
  const sheetW = doc.pageWidthIn + doc.bleedIn * 2
  const sheetH = doc.pageHeightIn + doc.bleedIn * 2
  return (
    <RenderProvider value={{ doc, content, mode: 'print', photoSrc: editorPhotoSrc(doc.id) }}>
      <style>{`@page { size: ${sheetW}in ${sheetH}in; margin: 0 } html, body { margin: 0; padding: 0; background: #fff }`}</style>
      {doc.pages.map((page) => (
        <section key={page.id} className="gz-sheet" data-page={page.index + 1}
          style={{ width: `${sheetW}in`, height: `${sheetH}in`, padding: `${doc.bleedIn}in`, background: page.background === 'paper' ? doc.theme.paper : '#fff', breakAfter: 'page', overflow: 'hidden', boxSizing: 'border-box' }}>
          <PageSurface widthIn={doc.pageWidthIn} heightIn={doc.pageHeightIn} bleedIn={doc.bleedIn} safeIn={doc.safeIn}
            scale={SCREEN_DPI} theme={doc.theme} background={page.background}>
            <PageView page={page} scale={SCREEN_DPI} />
          </PageSurface>
        </section>
      ))}
    </RenderProvider>
  )
}
