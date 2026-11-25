import { expect, test, type Page } from '@playwright/test'
import sharp from 'sharp'
import { readFileSync } from 'node:fs'
import { createSessionToken, SESSION_COOKIE } from '../src/auth/session'
import { addToPage, newPaper } from './helpers'

// Sign in with a session cookie: the login form is rate limited (5 attempts per 15 minutes).
async function signIn(page: Page): Promise<void> {
  const line = readFileSync('.env', 'utf8').split(/\r?\n/).find((l) => l.startsWith('SESSION_SECRET='))
  const secret = line ? line.slice('SESSION_SECRET='.length).replace(/^"|"$/g, '') : ''
  await page.context().addCookies([{ name: SESSION_COOKIE, value: await createSessionToken(secret), domain: 'localhost', path: '/' }])
  await page.goto('/editor')
}

// A wide green "logo" on white: it must show whole in the ad (not cropped) and print gray.
const logo = () =>
  sharp({ create: { width: 600, height: 200, channels: 3, background: { r: 255, g: 255, b: 255 } } })
    .composite([{ input: { create: { width: 400, height: 100, channels: 3, background: { r: 20, g: 140, b: 60 } } }, left: 100, top: 50 }])
    .png().toBuffer()

test('puts a Photobook photo into an ad, shows it on the print page, and removes it again', async ({ page }) => {
  await signIn(page)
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
  const saved = page.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().includes('/content/ad/') && (r.request().postData() ?? '').includes('imagePhotoId') && r.ok())
  await page.getByRole('button', { name: 'Use photo: Sam company logo' }).click()
  await saved
  await expect(block.locator('img')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('button', { name: 'Remove image' })).toBeVisible()

  // The ad's box and size reach the print page with the paper's autosave; leaving before it lands prints the old page.
  await expect(page.getByTestId('save-state')).toHaveText('Saved', { timeout: 15_000 })
  const id = page.url().split('/').pop()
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
