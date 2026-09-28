import { type Page, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'

export const passphrase = (): string => {
  const line = readFileSync('.env', 'utf8').split(/\r?\n/).find((l) => l.startsWith('EDITOR_PASSPHRASE='))
  return line ? line.slice('EDITOR_PASSPHRASE='.length).replace(/^"|"$/g, '') : ''
}

export async function login(page: Page): Promise<void> {
  await page.goto('/login')
  await page.getByLabel('Editor passphrase').fill(passphrase())
  await page.getByRole('button', { name: 'Enter' }).click()
  await expect(page).toHaveURL(/\/editor$/)
}

export async function newPaper(page: Page, prefix = 'E2E Gazette'): Promise<string> {
  const title = `${prefix} ${Date.now()}`
  await page.getByLabel('Paper title').fill(title)
  await page.getByRole('button', { name: 'New paper' }).click()
  await expect(page).toHaveURL(/\/editor\/[^/]+$/)
  return title
}
