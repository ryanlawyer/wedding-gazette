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
  await expect(page).toHaveURL(/\/editor$/, { timeout: 30_000 })
}

export async function newPaper(page: Page, couple = 'Ryan and Nicole'): Promise<void> {
  await page.getByRole('link', { name: 'Start a new paper' }).click()
  await page.getByLabel('The couple').fill(`${couple} ${Date.now()}`)
  await page.getByLabel('Masthead').fill('The Daily Vow')
  await page.getByRole('button', { name: 'Create my paper' }).click()
  await expect(page).toHaveURL(/\/editor\/(?!new)[^/]+$/, { timeout: 30_000 })
}

/** Presses one of the "Add to page" buttons, e.g. `addToPage(page, 'Headline')`. */
export async function addToPage(page: Page, label: string): Promise<void> {
  await page.getByRole('group', { name: 'Add to page' }).getByRole('button', { name: label, exact: true }).click()
}
