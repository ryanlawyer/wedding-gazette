import type { ConnectionView, SettingsView } from '@/settings/settingsRepo'

export interface Envelope<T> {
  success: boolean
  data: T | null
  error: string | null
}

export interface SettingsData {
  connections: ConnectionView[]
  settings: SettingsView
  hasEncryptionKey: boolean
}

async function api<T>(url: string, method: string, body?: unknown): Promise<Envelope<T>> {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const json = (await res.json().catch(() => null)) as Envelope<T> | null
  return json ?? { success: false, data: null, error: 'The server did not respond.' }
}

export const getSettingsData = () => api<SettingsData>('/api/settings', 'GET')

export const createConnection = (body: unknown) => api<ConnectionView>('/api/settings/connections', 'POST', body)

export const updateConnection = (id: string, body: unknown) =>
  api<ConnectionView>(`/api/settings/connections/${id}`, 'PATCH', body)

export const deleteConnection = (id: string) =>
  api<{ deleted: true }>(`/api/settings/connections/${id}`, 'DELETE')

export const setPick = (body: unknown) => api<SettingsView>('/api/settings/picks', 'POST', body)

export const listProviderModels = (body: unknown) => api<{ models: string[] }>('/api/settings/models', 'POST', body)

export const testConnection = (connectionId: string) => api<{ ok: true }>('/api/settings/test', 'POST', { connectionId })
