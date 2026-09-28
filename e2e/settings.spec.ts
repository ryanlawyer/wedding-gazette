import { expect, test } from '@playwright/test'
import { login } from './helpers'

test('reaches AI settings from the paper list and shows the empty state', async ({ page }) => {
  await login(page)
  await page.getByRole('link', { name: 'AI settings' }).click()
  await expect(page).toHaveURL(/\/editor\/settings$/)
  await expect(page.getByRole('heading', { name: 'AI settings' })).toBeVisible()
  await expect(page.getByTestId('connections-empty')).toBeVisible()
})
