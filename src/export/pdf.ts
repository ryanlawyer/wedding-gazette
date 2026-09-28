import { chromium } from 'playwright'
import { SESSION_COOKIE } from '@/auth/session'

export interface RenderedPdf {
  pdf: Buffer
  overflowCount: number
  pageCount: number
}

/** The app's own address, used by headless Chromium to load the print page. */
export const internalOrigin = (): string => process.env.INTERNAL_URL || `http://127.0.0.1:${process.env.PORT || 3000}`

/**
 * Render /print/<id> in headless Chromium and save it as a PDF sized by the
 * page's @page rule (trim + bleed). `sessionToken` lets the renderer pass auth.
 */
export async function renderPdf(publicationId: string, sessionToken: string, origin = internalOrigin()): Promise<RenderedPdf> {
  const browser = await chromium.launch()
  try {
    const context = await browser.newContext()
    const { hostname } = new URL(origin)
    await context.addCookies([{ name: SESSION_COOKIE, value: sessionToken, domain: hostname, path: '/', httpOnly: true, sameSite: 'Lax' }])
    const page = await context.newPage()
    const res = await page.goto(`${origin}/print/${publicationId}`, { waitUntil: 'networkidle', timeout: 120_000 })
    if (!res?.ok()) throw new Error(`Print page failed to load (${res?.status() ?? 'no response'})`)
    await page.evaluate(() => document.fonts.ready)
    const overflowCount = await page.locator('[data-overflow="true"]').count()
    const pageCount = await page.locator('.gz-sheet').count()
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true })
    return { pdf: Buffer.from(pdf), overflowCount, pageCount }
  } finally {
    await browser.close()
  }
}
