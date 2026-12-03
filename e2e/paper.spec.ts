import { expect, test } from '@playwright/test'
import sharp from 'sharp'
import { login, newPaper } from './helpers'

// Needs AI_PROVIDER="fake" in .env so the assistant answers without an API key.
/** Every page's size in points, read from the PDF's /MediaBox entries. */
function pageSizes(pdf: Buffer): string[] {
  return [...pdf.toString('latin1').matchAll(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/g)].map((m) => `${Number(m[1])} x ${Number(m[2])}`)
}

test('writes a story, adds a photo, exports a PDF, and reads the paper online', async ({ page }) => {
  test.setTimeout(360_000)
  await login(page)
  await newPaper(page)

  // Front-page lead: write it with the assistant.
  const lead = page.locator('.gz-page [data-kind="story"]').first()
  await lead.click()
  await page.getByRole('button', { name: 'Write it' }).click()
  await expect(lead.locator('.gz-story-head')).toContainText('Make News', { timeout: 30_000 })

  // Photo: upload into the front-page photo box.
  await page.locator('.gz-page [data-kind="photo"]').first().click()
  const jpg = await sharp({ create: { width: 2400, height: 1800, channels: 3, background: '#808080' } }).jpeg().toBuffer()
  await page.getByLabel(/Upload a photo/).setInputFiles({ name: 'couple.jpg', mimeType: 'image/jpeg', buffer: jpg })
  await expect(page.getByText(/dpi at this size/)).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('save-state')).toHaveText('Saved', { timeout: 15_000 })

  // Export.
  await page.getByRole('button', { name: 'Export PDF' }).click()
  const download = page.getByRole('link', { name: 'Download PDF' })
  await expect(download).toBeVisible({ timeout: 150_000 })
  const pdf = await page.request.get((await download.getAttribute('href'))!)
  expect(pdf.headers()['content-type']).toBe('application/pdf')
  expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-')
  // The press PDF keeps trim + bleed: 11.25 x 17.25 in.
  expect(pageSizes(await pdf.body())).toEqual(Array(4).fill('810 x 1242'))

  // The vendor PDF (MakeMyNewspaper) is exactly 11 x 17 in, no bleed, same 4 pages.
  await page.getByRole('button', { name: /^Vendor PDF/ }).click()
  await expect(page.getByText(/pages ready for MakeMyNewspaper/)).toBeVisible({ timeout: 150_000 })
  const vendorPdf = await page.request.get((await download.getAttribute('href'))!)
  expect(vendorPdf.headers()['content-type']).toBe('application/pdf')
  expect(pageSizes(await vendorPdf.body())).toEqual(Array(4).fill('792 x 1224'))
  await page.getByRole('dialog', { name: 'Export' }).getByRole('button', { name: 'Close' }).click()

  // A new paper is private: the link is a plain 404 that does not name the paper.
  const shareButton = page.getByRole('button', { name: /^Share/ })
  await expect(shareButton).toContainText('Private')
  await shareButton.click()
  const sharePanel = page.getByRole('dialog', { name: 'Share' })
  await expect(sharePanel.getByText('This link works after you publish.')).toBeVisible()
  const shareUrl = await page.getByLabel('Share link').inputValue()
  const reader = await page.context().browser()!.newPage()
  expect((await reader.goto(shareUrl))!.status()).toBe(404)
  expect(await reader.title()).not.toContain('The Daily Vow')

  // Publish, and the paper reads online without logging in.
  await sharePanel.getByRole('button', { name: 'Publish web edition' }).click()
  await expect(sharePanel.getByText(/^Published on /)).toBeVisible()
  await expect(shareButton).toContainText('Live')
  expect((await reader.reload())!.status()).toBe(200)
  await expect(reader.getByText('Page 1 of 4')).toBeVisible()
  await expect(reader.locator('.gz-nameplate')).toHaveText('The Daily Vow')
  await reader.getByRole('link', { name: 'Read as articles' }).click()
  await expect(reader.getByRole('heading', { level: 2 }).first()).toContainText('Make News')

  // Unpublish: the link is a 404 again at once.
  await sharePanel.getByRole('button', { name: 'Unpublish' }).click()
  await expect(sharePanel.getByRole('button', { name: 'Publish web edition' })).toBeVisible()
  await expect(shareButton).toContainText('Private')
  expect((await reader.goto(shareUrl))!.status()).toBe(404)
})
