'use client'

import { useId } from 'react'

export function TextField({ label, value, onChange, rows, placeholder, className = '' }: {
  label: string; value: string; onChange: (v: string) => void; rows?: number; placeholder?: string; className?: string
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="field-label">{label}</label>
      {rows
        ? <textarea id={id} rows={rows} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={`input resize-y ${className}`} />
        : <input id={id} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={`input ${className}`} />}
    </div>
  )
}

const asNumber = (raw: string): number | null => {
  const n = Number(raw)
  return raw !== '' && Number.isFinite(n) ? n : null
}

export function NumberField({ label, value, onChange, step = 0.125, min, max }: {
  label: string; value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="field-label">{label}</label>
      <input id={id} type="number" step={step} min={min} max={max} value={value} className="input"
        onChange={(e) => { const n = asNumber(e.target.value); if (n !== null) onChange(n) }} />
    </div>
  )
}

/** A short label and unit around a monospace number, as on the position grid. `label` is the accessible name. */
export function UnitField({ label, short, unit, value, onChange, step = 0.125, min }: {
  label: string; short: string; unit: string; value: number; onChange: (v: number) => void; step?: number; min?: number
}) {
  return (
    <label className="flex h-9 items-center gap-2 rounded-md border border-field-border bg-field px-2.5 text-xs text-muted">
      {short}
      <input type="number" aria-label={label} step={step} min={min} value={value}
        className="w-full min-w-0 bg-transparent text-right font-plex text-[13px] tabular-nums text-ink outline-none"
        onChange={(e) => { const n = asNumber(e.target.value); if (n !== null) onChange(n) }} />
      {unit}
    </label>
  )
}

export function SelectField<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: readonly T[] | { value: T; label: string }[]; onChange: (v: T) => void
}) {
  const id = useId()
  const opts = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o))
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="field-label">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)} className="input">
        {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  )
}

export function CheckField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId()
  return (
    <div className="flex items-center gap-2">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-ink" />
      <label htmlFor={id} className="text-sm text-body">{label}</label>
    </div>
  )
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-rule pt-4">
      <h3 className="eyebrow">{title}</h3>
      {children}
    </section>
  )
}
