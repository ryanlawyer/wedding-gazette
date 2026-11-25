import { type Page, expect } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'
import { createSessionToken, SESSION_COOKIE } from '../src/auth/session'

/** A setting from `.env` when it has one, else from the process environment (CI writes no `.env`). */
export function envValue(name: string): string {
  const line = existsSync('.env') ? readFileSync('.env', 'utf8').split(/\r?\n/).find((l) => l.startsWith(`${name}=`)) : undefined
  return line ? line.slice(name.length + 1).replace(/^"|"$/g, '') : (process.env[name] ?? '')
}

export const passphrase = (): string => envValue('EDITOR_PASSPHRASE')

/**
 * Signs in with a session cookie instead of the login form. The login route allows 5 attempts per
 * 15 minutes, so specs that sign in this way keep the suite clear of 429s.
 */
export async function signIn(page: Page): Promise<void> {
  const token = await createSessionToken(envValue('SESSION_SECRET'))
  await page.context().addCookies([{ name: SESSION_COOKIE, value: token, domain: 'localhost', path: '/' }])
  await page.goto('/editor')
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

/**
 * Saves the open paper from outside the editor, the way the connector does:
 * a PUT of the whole doc with the current saved revision, using the page's session cookies.
 */
export async function changeOutOfBand(page: Page, title: string): Promise<void> {
  const id = page.url().split('/').pop()
  const read = async (path: string) => ((await (await page.request.get(`/api/publications/${id}/${path}`)).json()) as { data: never }).data
  const { revision } = (await read('revision')) as { revision: number }
  const doc = (await read('doc')) as { title: string }
  const res = await page.request.put(`/api/publications/${id}/doc`, {
    headers: { 'x-base-revision': String(revision) },
    data: { ...doc, title },
  })
  expect(res.ok()).toBe(true)
}
