'use client'

import type { Finding } from '@/export/preflight'
import type { PrintFormat } from '@/export/printFormat'
import { useEditorStore } from './store'
import { save } from './useAutosave'
import { waitUntilSaved } from './waitUntilSaved'

export interface ExportResult { findings: Finding[]; format: PrintFormat; pageCount: number; pdfUrl: string }

/**
 * The server renders the saved paper, so save now (unless an autosave is already in flight), wait until the
 * document and every story edit have reached the server, and only then ask for the PDF.
 */
export async function exportPublication(publicationId: string, format: PrintFormat = 'press'): Promise<ExportResult> {
  const s = useEditorStore.getState()
  if (s.dirty && s.doc) await save(s.doc)
  await waitUntilSaved()
  const res = await fetch(`/api/publications/${publicationId}/export`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ format }),
  })
  const json = (await res.json().catch(() => null)) as { success?: boolean; data?: ExportResult | null; error?: string | null } | null
  if (!json?.success || !json.data) throw new Error(json?.error ?? 'Export failed.')
  return json.data
}
