import { expect, test } from '@playwright/test'
import { changeOutOfBand, login, newPaper } from './helpers'

test('tells the desk when the paper changed elsewhere, and Reload clears it', async ({ page }) => {
  await login(page)
  await newPaper(page)
  const notice = page.getByTestId('remote-change')
  await expect(notice).toHaveCount(0)

  await changeOutOfBand(page, 'Changed by Claude')

  // The editor polls about every 15 seconds.
  await expect(notice).toContainText('This paper was changed elsewhere', { timeout: 30_000 })
  await expect(page.getByText('Changed in another tab')).toHaveCount(0)

  await notice.getByRole('button', { name: 'Reload to see changes' }).click()
  await expect(page.getByText('Changed by Claude')).toBeVisible({ timeout: 30_000 })
  await expect(notice).toHaveCount(0)
})
