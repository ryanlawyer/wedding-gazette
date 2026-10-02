import { expect, test } from '@playwright/test'
import { addToPage, login, newPaper } from './helpers'

test('rejects a wrong passphrase, then logs in, creates a paper, drags a block, and it persists', async ({ page }) => {
  await page.goto('/editor')
  await expect(page).toHaveURL(/\/login/)
  await page.getByLabel('Editor passphrase').fill('definitely wrong')
  await page.getByRole('button', { name: 'Enter' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Wrong passphrase.' })).toBeVisible()

  await login(page)
  await newPaper(page)

  await addToPage(page, 'Headline')
  const added = page.locator('[data-kind="headline"][data-selected="true"]')
  await expect(added).toBeVisible()
  const id = await added.getAttribute('data-block-id')
  const block = page.locator(`[data-block-id="${id}"]`)
  const before = (await block.boundingBox())!
  const cx = before.x + before.width / 2
  const cy = before.y + before.height / 2
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  await page.mouse.move(cx + 120, cy + 60, { steps: 8 })
  await page.mouse.up()
  const after = (await block.boundingBox())!
  expect(after.x).toBeGreaterThan(before.x + 50)

  await expect(page.getByTestId('save-state')).toHaveText('Saved', { timeout: 10_000 })
  await page.reload()
  const reloaded = (await block.boundingBox())!
  expect(Math.abs(reloaded.x - after.x)).toBeLessThan(2)
  expect(Math.abs(reloaded.y - after.y)).toBeLessThan(2)
})

test('one press on an unselected block selects it and drags it', async ({ page }) => {
  await login(page)
  await newPaper(page)

  await addToPage(page, 'Headline')
  const id = await page.locator('[data-kind="headline"][data-selected="true"]').getAttribute('data-block-id')
  const block = page.locator(`[data-block-id="${id}"]`)
  await page.getByTestId('canvas').click({ position: { x: 4, y: 4 } })
  await expect(block).toHaveAttribute('data-selected', 'false')

  const before = (await block.boundingBox())!
  const cx = before.x + before.width / 2
  const cy = before.y + before.height / 2
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  await page.mouse.move(cx + 120, cy + 60, { steps: 8 })
  await page.mouse.up()

  await expect(block).toHaveAttribute('data-selected', 'true')
  const after = (await block.boundingBox())!
  expect(after.x).toBeGreaterThan(before.x + 50)
  expect(after.y).toBeGreaterThan(before.y + 25)
})

test('Fit page zooms so the whole page, bleed included, is visible in the canvas', async ({ page }) => {
  await login(page)
  await newPaper(page)

  await page.getByLabel('Zoom').selectOption({ label: 'Fit page' })
  const canvas = (await page.getByTestId('canvas').boundingBox())!
  const sheet = (await page.getByTestId('page-surface').boundingBox())!
  const bleed = 0.125 * 96 * (sheet.width / (11 * 96))
  expect(sheet.x - bleed).toBeGreaterThanOrEqual(canvas.x)
  expect(sheet.y - bleed).toBeGreaterThanOrEqual(canvas.y)
  expect(sheet.x + sheet.width + bleed).toBeLessThanOrEqual(canvas.x + canvas.width)
  expect(sheet.y + sheet.height + bleed).toBeLessThanOrEqual(canvas.y + canvas.height)
  await expect(page.getByLabel('Zoom')).toHaveValue(/^\d/)
})

test('API rejects unauthenticated requests', async ({ request }) => {
  const res = await request.get('/api/publications')
  expect(res.status()).toBe(401)
})
