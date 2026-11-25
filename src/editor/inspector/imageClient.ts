'use client'

import type { Photo } from '@/domain/content'

async function post(url: string, body: unknown): Promise<Photo> {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  if (res.status === 401 || (res.redirected && new URL(res.url).pathname.startsWith('/login'))) {
    throw new Error('You are signed out. Reload the page and sign in.')
  }
  const json = (await res.json().catch(() => null)) as { success?: boolean; data?: Photo; error?: string } | null
  if (!json) throw new Error(`The server did not answer (${res.status}). Try again in a minute.`)
  if (!res.ok || !json.success || !json.data) throw new Error(json.error ?? `The image tool failed (${res.status}).`)
  return json.data
}

export const generateImage = (publicationId: string, prompt: string, kind: 'illustration' | 'cartoon'): Promise<Photo> =>
  post('/api/images/generate', { publicationId, prompt, kind })

export const stylizePhoto = (publicationId: string, photoId: string, style: string): Promise<Photo> =>
  post('/api/images/stylize', { publicationId, photoId, style })
