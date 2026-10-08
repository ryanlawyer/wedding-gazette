import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/data/prisma'
import { createPublication } from '@/data/publicationRepo'
import { callTool } from '../toolTestSupport'
import { baseEnv, getAccessToken } from '../testSupport'

// export_pdf drives headless Chromium against a RUNNING copy of the app on the same database, so this test
// only runs when INTERNAL_URL (that server) and its SESSION_SECRET are given:
//   INTERNAL_URL=http://127.0.0.1:3117 SESSION_SECRET=<the dev server's> npx vitest run --config vitest.integration.config.mts export
const server = process.env.INTERNAL_URL
const secret = process.env.SESSION_SECRET

const fake = vi.hoisted(() => ({ env: {} as Record<string, unknown> }))
vi.mock('@/config/env', () => ({ env: () => fake.env }))

let paperId = ''
let storageDir = ''
let token = ''

beforeAll(async () => {
  if (!server || !secret) return
  storageDir = await mkdtemp(join(tmpdir(), 'gazette-mcp2-export-'))
  process.env.STORAGE_DIR = storageDir
  fake.env = { ...baseEnv, SESSION_SECRET: secret, PUBLIC_URL: server }
  token = await getAccessToken('198.51.100.22')
  paperId = (await createPublication({ title: 'Export Paper' })).id
})

afterAll(async () => {
  if (paperId) await prisma.publication.delete({ where: { id: paperId } })
  if (storageDir) await rm(storageDir, { recursive: true, force: true })
})

describe('export_pdf', () => {
  it.skipIf(!server || !secret)('renders the PDF and returns the page count, preflight findings and download link', async () => {
    const out = await callTool(token, 'export_pdf', { paperId })
    expect(out.isError).toBe(false)
    const result = out.json()
    expect(result.pageCount).toBe(4)
    expect(Array.isArray(result.findings)).toBe(true)
    expect(result.pdfUrl).toMatch(new RegExp(`/api/publications/${paperId}/exports/[0-9a-f-]+$`))
  }, 240_000)
})
