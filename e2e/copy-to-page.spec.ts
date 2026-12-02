import { expect, test } from '@playwright/test'
import { addToPage, login, newPaper } from './helpers'

test('copies a story to another page as its own article, then moves one and undoes the move', async ({ page }) => {
  test.setTimeout(120_000)
  await login(page)
  await newPaper(page)
  const sheet = page.locator('.gz-page')

  // A new story box on page 1 with its own article.
  await addToPage(page, 'Story')
  await page.getByRole('button', { name: 'New story' }).click()
  await page.getByLabel('Headline', { exact: true }).fill('The First Telling')
  await expect(sheet).toContainText('The First Telling')

  // Copy it to page 2: the editor jumps there with the copy selected.
  await page.getByLabel('Page', { exact: true }).selectOption({ label: 'Page 2' })
  await page.getByRole('button', { name: 'Copy to page' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Copied to Page 2.' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page')
  await expect(sheet).toContainText('The First Telling')

  // Editing the copy leaves the original alone.
  await page.getByLabel('Headline', { exact: true }).fill('A Second Telling')
  await expect(sheet).toContainText('A Second Telling')
  await page.getByRole('button', { name: 'Page 1' }).click()
  await expect(sheet).toContainText('The First Telling')
  await expect(sheet).not.toContainText('A Second Telling')

  // Move the original to page 3, then undo puts it back on page 1.
  await sheet.locator('[data-kind="story"]').filter({ hasText: 'The First Telling' }).click()
  await page.getByLabel('Page', { exact: true }).selectOption({ label: 'Page 3' })
  await page.getByRole('button', { name: 'Move to page' }).click()
  await expect(page.getByRole('button', { name: 'Page 3' })).toHaveAttribute('aria-current', 'page')
  await expect(sheet).toContainText('The First Telling')
  await page.getByRole('button', { name: 'Page 1' }).click()
  await expect(sheet).not.toContainText('The First Telling')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(sheet).toContainText('The First Telling')
  await expect(page.getByTestId('save-state')).toHaveText('Saved', { timeout: 15_000 })
})
