import { expect, test } from '@playwright/test'
import { newPaper, signIn } from './helpers'

// Runs against the fake providers (AI_PROVIDER="fake"): the fake vision model ignores the screenshot but the
// route still renders it with headless Chromium, and the fake writing model answers "New layouts" offline.
// Polish needs INTERNAL_URL to point at this dev server; playwright.config.ts sets it for the e2e server.

test('Polish this page lists the vision issues, and Apply selected changes the page in one undo step', async ({ page }) => {
  await signIn(page)
  await newPaper(page)
  const headline = page.locator('[data-kind="headline"] .gz-headline')
  await expect(headline).toHaveAttribute('style', /font-size: 84em/)

  await page.getByRole('button', { name: 'Polish this page' }).click()
  const dialog = page.getByRole('dialog', { name: 'Polish this page' })
  const issues = dialog.getByRole('list', { name: 'Suggested fixes' }).getByRole('listitem')
  await expect(issues).toHaveCount(3, { timeout: 90_000 })
  await expect(issues.first()).toContainText('The headline is too big for its space.')

  await dialog.getByRole('button', { name: 'Apply selected' }).click()
  await expect(dialog).toBeHidden({ timeout: 60_000 })
  await expect(headline).toHaveAttribute('style', /font-size: 72em/)

  // The size and resize fixes are one step: a single Undo brings the headline back to its old size.
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(headline).toHaveAttribute('style', /font-size: 84em/)
})

test('New layouts shows arrangements, and using one keeps the page content', async ({ page }) => {
  await signIn(page)
  await newPaper(page)
  const masthead = page.locator('[data-kind="masthead"]')
  const id = await masthead.getAttribute('data-block-id')
  const before = await masthead.boundingBox()
  expect(id).toBeTruthy()

  await page.getByRole('button', { name: 'New layouts' }).click()
  const dialog = page.getByRole('dialog', { name: 'New layouts' })
  await expect(dialog.getByRole('list', { name: 'Suggested layouts' }).getByRole('listitem')).toHaveCount(3, { timeout: 30_000 })

  await dialog.getByRole('button', { name: 'Use layout 2' }).click()
  await expect(dialog).toBeHidden()
  await expect(masthead).toHaveAttribute('data-block-id', id!) // the masthead kept its block, so its content came along
  await expect(page.locator('[data-kind="story"]')).toHaveCount(3)
  expect((await masthead.boundingBox())!.width).toBeLessThan(before!.width) // two columns: narrower boxes

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect.poll(async () => (await masthead.boundingBox())!.width).toBeCloseTo(before!.width, 0)
})
