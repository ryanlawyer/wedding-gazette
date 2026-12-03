import { chromium, type Page } from 'playwright'
import { SESSION_COOKIE } from '@/auth/session'
import type { PrintFormat } from './printFormat'

export interface RenderedPdf {
  pdf: Buffer
  overflowCount: number
  pageCount: number
}

/** The app's own address, used by headless Chromium to load the print page. */
export const internalOrigin = (): string => process.env.INTERNAL_URL || `http://127.0.0.1:${process.env.PORT || 3000}`

/**
 * Launch headless Chromium signed in with `sessionToken`, load /print/<id>, wait for fonts, and hand the
 * page to `withPage`. The browser is always closed. Shared by the PDF export and the page screenshot.
 */
async function withPrintPage<T>(publicationId: string, sessionToken: string, origin: string, withPage: (page: Page) => Promise<T>, format: PrintFormat = 'press'): Promise<T> {
  const browser = await chromium.launch()
  try {
    const context = await browser.newContext()
    const { hostname } = new URL(origin)
    await context.addCookies([{ name: SESSION_COOKIE, value: sessionToken, domain: hostname, path: '/', httpOnly: true, sameSite: 'Lax' }])
    const page = await context.newPage()
    const query = format === 'vendor' ? '?format=vendor' : ''
    const res = await page.goto(`${origin}/print/${publicationId}${query}`, { waitUntil: 'networkidle', timeout: 120_000 })
    if (!res?.ok()) throw new Error(`Print page failed to load (${res?.status() ?? 'no response'})`)
    await page.evaluate(() => document.fonts.ready)
    return await withPage(page)
  } finally {
    await browser.close()
  }
}

/**
 * Render /print/<id> in headless Chromium and save it as a PDF sized by the page's @page rule: trim + bleed
 * for the press PDF, trim only for the vendor PDF. `sessionToken` lets the renderer pass auth.
 */
export async function renderPdf(publicationId: string, sessionToken: string, format: PrintFormat = 'press', origin = internalOrigin()): Promise<RenderedPdf> {
  return withPrintPage(publicationId, sessionToken, origin, async (page) => {
    const overflowCount = await page.locator('[data-overflow="true"]').count()
    const pageCount = await page.locator('.gz-sheet').count()
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true })
    return { pdf: Buffer.from(pdf), overflowCount, pageCount }
  }, format)
}

/** Screenshot one printed sheet (1-based `pageNumber`) of /print/<id> as PNG bytes, bleed included. */
export async function renderPageImage(publicationId: string, pageNumber: number, sessionToken: string, origin = internalOrigin()): Promise<Buffer> {
  return withPrintPage(publicationId, sessionToken, origin, async (page) => {
    const sheet = page.locator(`section.gz-sheet[data-page="${pageNumber}"]`)
    if ((await sheet.count()) === 0) throw new Error(`Page ${pageNumber} is not on the print page`)
    return Buffer.from(await sheet.screenshot({ type: 'png' }))
  })
}
