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
  /** `andTest` is true when the editor pressed Save and test: the saved connection should be tested next. */
  onSaved: (saved: ConnectionView, andTest: boolean) => void
  onCancel?: () => void
}

const LABEL = 'flex flex-col gap-1.5 field-label'
const HINT = 'font-normal text-muted'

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

  const save = async (andTest: boolean) => {
    setBusy('save'); setError(null)
    const res = editing
      ? await updateConnection(editing.id, { label, model, ...(apiKey ? { key: apiKey } : {}) })
      : await createConnection({ provider, capability, label, model, key: apiKey })
    setBusy(null)
    if (res.success && res.data) { onSaved(res.data, andTest); return }
    setError(res.error ?? 'Could not save the connection.')
  }

  const canSave = label.trim() && model.trim() && (isEdit || apiKey.trim()) && !busy

  return (
    <section aria-label={isEdit ? `Edit ${editing?.label}` : 'Add a connection'} className="flex flex-col gap-4 rounded-lg border border-ink bg-panel p-6">
      <h3 className="font-title text-xl font-semibold">{isEdit ? `Edit ${editing?.label}` : 'Add a connection'}</h3>

      <div className="grid gap-4 sm:grid-cols-3">
        <label className={LABEL}>Service
          <select className="input" value={provider} disabled={isEdit} onChange={(e) => pickProvider(e.target.value as Provider)}>
            {PROVIDERS.map((p) => <option key={p} value={p}>{PROVIDER_LABELS[p]}</option>)}
          </select>
        </label>
        <label className={LABEL}>Use it for
          <select className="input" value={capability} disabled={isEdit} onChange={(e) => { setCapability(e.target.value as Capability); setModels([]) }}>
            {offered.map((c) => <option key={c} value={c}>{CAPABILITY_LABELS[c]}</option>)}
          </select>
        </label>
        <label className={LABEL}>Name
          <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. My Claude key" />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className={LABEL}>API key {isEdit && <span className={HINT}>(leave blank to keep the current key)</span>}
          <input type="password" autoComplete="off" className="input font-plex" value={apiKey}
            onChange={(e) => setApiKey(e.target.value)} disabled={!hasEncryptionKey}
            placeholder={isEdit ? `•••• ${editing?.keyLast4}` : `Paste the key from ${PROVIDER_LABELS[provider]}`} />
          <span className={HINT}>Stored encrypted. Only the last four characters are shown after saving.</span>
        </label>
        <div className="flex items-start gap-2">
          <label className={`${LABEL} flex-1`}>Model
            <input className="input font-plex" list={listId} value={model} onChange={(e) => setModel(e.target.value)} placeholder="Choose or type a model" />
            <datalist id={listId}>{models.map((m) => <option key={m} value={m} />)}</datalist>
            <span className={HINT}>{models.length > 0 ? `Loaded from ${PROVIDER_LABELS[provider]} for this key.` : 'Load the list from the service, or type the name.'}</span>
          </label>
          <button type="button" className="btn mt-[1.375rem]" disabled={!!busy} onClick={loadModels}>
            {busy === 'list' ? 'Listing…' : 'List models'}
          </button>
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-bad">{error}</p>}

      <div className="flex justify-end gap-3">
        {onCancel && <button type="button" className="btn btn-quiet no-underline!" onClick={onCancel}>Cancel</button>}
        <button type="button" className="btn min-h-10! px-5! text-sm!" disabled={!canSave} onClick={() => save(true)}>
          Save and test
        </button>
        <button type="button" className="btn btn-primary min-h-10! px-5! text-sm!" disabled={!canSave} onClick={() => save(false)}>
          {busy === 'save' ? 'Saving…' : isEdit ? 'Save changes' : 'Add connection'}
        </button>
      </div>
    </section>
  )
}
