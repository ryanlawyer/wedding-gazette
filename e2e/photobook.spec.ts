import { expect, test } from '@playwright/test'
import sharp from 'sharp'
import { addToPage, login, newPaper } from './helpers'

const tinyJpeg = (shade: number) =>
  sharp({ create: { width: 400, height: 300, channels: 3, background: { r: shade, g: shade, b: shade } } }).jpeg().toBuffer()

test('uploads two photos to the Photobook, captions one and puts it in a photo box', async ({ page }) => {
  await login(page)
  await newPaper(page)
  await addToPage(page, 'Photo')
  const block = page.locator('[data-kind="photo"][data-selected="true"]')
  await expect(block).toBeVisible()

  await page.getByRole('button', { name: 'Photobook' }).click()
  const book = page.getByRole('dialog', { name: 'Photobook' })
  await book.getByLabel('Add photos').setInputFiles([
    { name: 'one.jpg', mimeType: 'image/jpeg', buffer: await tinyJpeg(60) },
    { name: 'two.jpg', mimeType: 'image/jpeg', buffer: await tinyJpeg(200) },
  ])
  const cards = book.locator('ul.grid > li')
  await expect(cards).toHaveCount(2, { timeout: 60_000 })
  await expect(book.getByText('Unused')).toHaveCount(2)

  await cards.first().getByLabel('Caption').fill('The first dance')
  await cards.first().getByRole('button', { name: 'Use in selected box' }).click()
  await expect(book.getByText('Used', { exact: true })).toHaveCount(1)
  await expect(book.getByText('Unused')).toHaveCount(1)

  await book.getByRole('button', { name: 'Close' }).click()
  const img = block.locator('img')
  await expect(img).toBeVisible({ timeout: 30_000 })
  await expect(img).toHaveAttribute('alt', 'The first dance')
})
