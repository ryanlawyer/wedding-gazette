import { expect, test } from '@playwright/test'
import { login, newPaper } from './helpers'

// Runs against the fake image provider (AI_PROVIDER="fake"), which draws a small black-on-white PNG offline.
test('generates an illustration from the Photo panel and shows it on the page', async ({ page }) => {
  await login(page)
  await newPaper(page)

  await page.getByLabel('Add block').selectOption('photo')
  const block = page.locator('[data-kind="photo"][data-selected="true"]')
  await expect(block).toBeVisible()
  await expect(block.locator('img')).toHaveCount(0)

  await page.getByLabel('Describe the picture').fill('a corner bakery storefront')
  await page.getByRole('button', { name: 'Generate illustration' }).click()

  const img = block.locator('img')
  await expect(img).toBeVisible({ timeout: 30_000 })
  await expect(async () => {
    const w = await img.evaluate((el: HTMLImageElement) => el.naturalWidth)
    expect(w).toBeGreaterThan(0)
  }).toPass({ timeout: 30_000 })
})
