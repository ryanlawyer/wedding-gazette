'use client'

import { useId, useState } from 'react'
import {
  CAPABILITY_LABELS, PROVIDER_CAPABILITIES, PROVIDER_LABELS, PROVIDERS,
  type Capability, type Provider,
} from '@/settings/providers'
import type { ConnectionView } from '@/settings/settingsRepo'
import { createConnection, listProviderModels, updateConnection } from './settingsApi'

interface Props {
  editing?: ConnectionView
  hasEncryptionKey: boolean
  onSaved: () => void
  onCancel?: () => void
}

export function ConnectionForm({ editing, hasEncryptionKey, onSaved, onCancel }: Props) {
  const listId = useId()
  const [provider, setProvider] = useState<Provider>(editing?.provider ?? 'anthropic')
  const [capability, setCapability] = useState<Capability>(editing?.capabilities[0] ?? 'text')
  const [label, setLabel] = useState(editing?.label ?? '')
  const [model, setModel] = useState(editing?.model ?? '')
  const [apiKey, setApiKey] = useState('')
  const [models, setModels] = useState<string[]>([])
  const [busy, setBusy] = useState<'list' | 'save' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const offered = PROVIDER_CAPABILITIES[provider]
  const isEdit = Boolean(editing)

  const pickProvider = (next: Provider) => {
    setProvider(next)
    if (!PROVIDER_CAPABILITIES[next].includes(capability)) setCapability(PROVIDER_CAPABILITIES[next][0])
    setModels([])
  }

  const loadModels = async () => {
    setBusy('list'); setError(null)
    const body = editing && !apiKey
      ? { provider, capability, connectionId: editing.id }
      : { provider, capability, key: apiKey }
    const res = await listProviderModels(body)
    if (res.success && res.data) setModels(res.data.models)
    else setError(res.error ?? 'Could not list models. Type the model name instead.')
    setBusy(null)
  }

  const save = async () => {
    setBusy('save'); setError(null)
    const res = editing
      ? await updateConnection(editing.id, { label, model, ...(apiKey ? { key: apiKey } : {}) })
      : await createConnection({ provider, capability, label, model, key: apiKey })
    setBusy(null)
    if (res.success) { onSaved(); return }
    setError(res.error ?? 'Could not save the connection.')
  }

  const canSave = label.trim() && model.trim() && (isEdit || apiKey.trim()) && !busy

  return (
    <div className="flex flex-col gap-3 rounded border p-4">
      <h3 className="font-semibold">{isEdit ? `Edit ${editing?.label}` : 'Add a connection'}</h3>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">Provider
          <select className="rounded border px-2 py-1" value={provider} disabled={isEdit}
            onChange={(e) => pickProvider(e.target.value as Provider)}>
            {PROVIDERS.map((p) => <option key={p} value={p}>{PROVIDER_LABELS[p]}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">Purpose
          <select className="rounded border px-2 py-1" value={capability} disabled={isEdit}
            onChange={(e) => { setCapability(e.target.value as Capability); setModels([]) }}>
            {offered.map((c) => <option key={c} value={c}>{CAPABILITY_LABELS[c]}</option>)}
          </select>
        </label>
      </div>

      <label className="flex flex-col gap-1 text-sm">Label
        <input className="rounded border px-2 py-1" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. My Claude key" />
      </label>

      <label className="flex flex-col gap-1 text-sm">API key {isEdit && <span className="text-neutral-500">(leave blank to keep the current key)</span>}
        <input type="password" autoComplete="off" className="rounded border px-2 py-1" value={apiKey}
          onChange={(e) => setApiKey(e.target.value)} disabled={!hasEncryptionKey}
          placeholder={isEdit ? `•••• ${editing?.keyLast4}` : 'Paste the provider key'} />
      </label>

      <div className="flex items-end gap-2">
        <label className="flex flex-1 flex-col gap-1 text-sm">Model
          <input className="rounded border px-2 py-1" list={listId} value={model} onChange={(e) => setModel(e.target.value)} placeholder="Choose or type a model" />
          <datalist id={listId}>{models.map((m) => <option key={m} value={m} />)}</datalist>
        </label>
        <button type="button" className="rounded border px-2 py-1 text-sm disabled:opacity-50" disabled={!!busy} onClick={loadModels}>
          {busy === 'list' ? 'Listing…' : 'List models'}
        </button>
      </div>

      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

      <div className="flex gap-2">
        <button type="button" className="rounded bg-black px-3 py-1 text-sm text-white disabled:opacity-50" disabled={!canSave} onClick={save}>
          {busy === 'save' ? 'Saving…' : isEdit ? 'Save changes' : 'Add connection'}
        </button>
        {onCancel && <button type="button" className="rounded border px-3 py-1 text-sm" onClick={onCancel}>Cancel</button>}
      </div>
    </div>
  )
}
