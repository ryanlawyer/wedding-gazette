'use client'

import { useId } from 'react'

const input = 'w-full rounded border px-2 py-1 text-sm'

export function TextField({ label, value, onChange, rows }: { label: string; value: string; onChange: (v: string) => void; rows?: number }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-0.5">
      <label htmlFor={id} className="text-xs font-medium text-neutral-600">{label}</label>
      {rows
        ? <textarea id={id} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} className={input} />
        : <input id={id} value={value} onChange={(e) => onChange(e.target.value)} className={input} />}
    </div>
  )
}

export function NumberField({ label, value, onChange, step = 0.125, min, max }: {
  label: string; value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-0.5">
      <label htmlFor={id} className="text-xs font-medium text-neutral-600">{label}</label>
      <input id={id} type="number" step={step} min={min} max={max} value={value} className={input}
        onChange={(e) => { const n = Number(e.target.value); if (e.target.value !== '' && Number.isFinite(n)) onChange(n) }} />
    </div>
  )
}

export function SelectField<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: readonly T[] | { value: T; label: string }[]; onChange: (v: T) => void
}) {
  const id = useId()
  const opts = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o))
  return (
    <div className="flex flex-col gap-0.5">
      <label htmlFor={id} className="text-xs font-medium text-neutral-600">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)} className={input}>
        {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  )
}

export function CheckField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId()
  return (
    <div className="flex items-center gap-2">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <label htmlFor={id} className="text-sm">{label}</label>
    </div>
  )
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2 border-t pt-3">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">{title}</h3>
      {children}
    </section>
  )
}
