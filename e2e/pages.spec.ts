import { expect, test } from '@playwright/test'
import { login, newPaper } from './helpers'

test('names a page, keeps it after a reload, and clears it', async ({ page }) => {
  await login(page)
  await newPaper(page)

  await page.getByRole('button', { name: 'Page 2' }).click()
  await page.getByRole('textbox', { name: 'Page name' }).fill('Our story')
  await page.getByRole('textbox', { name: 'Page name' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Page 2' })).toContainText('2 · Our story')
  await expect(page.getByTestId('save-state')).toHaveText('Saved', { timeout: 15_000 })

  await page.reload()
  await expect(page.getByRole('button', { name: 'Page 2' })).toContainText('2 · Our story')
  await expect(page.getByRole('button', { name: 'Page 1' })).toContainText('Page 1')

  await page.getByRole('button', { name: 'Page 2' }).click()
  await page.getByRole('textbox', { name: 'Page name' }).fill('')
  await page.getByRole('textbox', { name: 'Page name' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Page 2' })).toContainText('Page 2')
})
