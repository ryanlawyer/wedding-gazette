import { expect, test } from '@playwright/test'
import sharp from 'sharp'
import { addToPage, login, newPaper } from './helpers'

// A wide green "logo" on white: it must show whole in the ad (not cropped) and print gray.
const logo = () =>
  sharp({ create: { width: 600, height: 200, channels: 3, background: { r: 255, g: 255, b: 255 } } })
    .composite([{ input: { create: { width: 400, height: 100, channels: 3, background: { r: 20, g: 140, b: 60 } } }, left: 100, top: 50 }])
    .png().toBuffer()

test('puts a Photobook photo into an ad, shows it on the print page, and removes it again', async ({ page }) => {
  await login(page)
  await newPaper(page)
  await page.getByRole('button', { name: 'Photobook' }).click()
  const book = page.getByRole('dialog', { name: 'Photobook' })
  await book.getByLabel('Add photos').setInputFiles([{ name: 'logo.png', mimeType: 'image/png', buffer: await logo() }])
  await expect(book.locator('ul.grid > li')).toHaveCount(1, { timeout: 60_000 })
  await book.getByLabel('Caption').fill('Sam company logo')
  await book.getByRole('button', { name: 'Close' }).click()

  await addToPage(page, 'Ad')
  const block = page.locator('[data-kind="ad"][data-selected="true"]')
  await page.getByRole('button', { name: 'New ad' }).click()
  await page.getByLabel('Headline').fill('Sam Tech Repair')
  await page.getByLabel('X (in)').fill('6.5')
  await page.getByLabel('Y (in)').fill('6')
  await page.getByLabel('Width (in)').fill('4')
  await page.getByLabel('Height (in)').fill('4')
  await page.getByRole('button', { name: 'Use photo: Sam company logo' }).click()
  await expect(block.locator('img')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('button', { name: 'Remove image' })).toBeVisible()

  const id = page.url().split('/').pop()
  await page.waitForTimeout(2500) // let autosave finish before the print page reads the paper
  await page.goto(`/print/${id}`)
  const printed = page.locator('.gz-ad-illustration img').first()
  await expect(printed).toBeVisible({ timeout: 30_000 })
  await expect.poll(() => printed.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  await page.locator('[data-kind="ad"]', { hasText: 'Sam Tech Repair' }).screenshot({ path: process.env.AD_SHOT ?? 'test-results/ad-photobook-print.png' })

  await page.goBack()
  await page.locator('[data-kind="ad"]', { hasText: 'Sam Tech Repair' }).click()
  await page.getByRole('button', { name: 'Remove image' }).click()
  await expect(page.locator('[data-kind="ad"] img')).toHaveCount(0)
})
