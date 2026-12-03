'use client'

import { guessIcon, isWeatherIcon, WEATHER_ICONS, WEATHER_MAX_DAYS } from '@/domain/weather'

type Item = Record<string, unknown>
const AUTO = 'auto'

/** Sets one field of one day; an empty value removes the field. Returns a new items array. */
export function setDayField(items: unknown[], index: number, key: 'icon' | 'high' | 'low', value: string): unknown[] {
  return items.map((it, i) => {
    if (i !== index || typeof it !== 'object' || it === null) return it
    const rest = Object.fromEntries(Object.entries(it).filter(([k]) => k !== key))
    return value === '' || value === AUTO ? rest : { ...rest, [key]: value }
  })
}

/** One small row per forecast day: icon, high and low. Label and text stay in the lines field. */
export function WeatherDayControls({ items, onChange }: { items: unknown; onChange: (items: unknown[]) => void }) {
  const list: unknown[] = Array.isArray(items) ? items : []
  if (list.length === 0) return null
  const str = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '')
  return (
    <div className="flex flex-col gap-1.5">
      <span className="field-label">Each day (first {WEATHER_MAX_DAYS} lines)</span>
      {list.length > WEATHER_MAX_DAYS && (
        <p role="alert" className="text-xs text-red-700">
          Only the first {WEATHER_MAX_DAYS} lines print. Lines {WEATHER_MAX_DAYS + 1} to {list.length} will not show on the page.
        </p>
      )}
      {list.slice(0, WEATHER_MAX_DAYS).map((raw, i) => {
        if (typeof raw !== 'object' || raw === null) return null
        const it = raw as Item
        const name = str(it.label) || `Day ${i + 1}`
        const auto = `auto (${guessIcon(str(it.text))})`
        return (
          <div key={i} className="flex items-center gap-1.5 text-xs">
            <span className="w-20 truncate" title={name}>{name}</span>
            <select aria-label={`${name} icon`} className="input flex-1 min-w-0" value={isWeatherIcon(it.icon) ? it.icon : AUTO}
              onChange={(e) => onChange(setDayField(list, i, 'icon', e.target.value))}>
              <option value={AUTO}>{auto}</option>
              {WEATHER_ICONS.map((ic) => <option key={ic} value={ic}>{ic}</option>)}
            </select>
            <input aria-label={`${name} high`} placeholder="High" maxLength={12} className="input w-14" value={str(it.high)}
              onChange={(e) => onChange(setDayField(list, i, 'high', e.target.value))} />
            <input aria-label={`${name} low`} placeholder="Low" maxLength={12} className="input w-14" value={str(it.low)}
              onChange={(e) => onChange(setDayField(list, i, 'low', e.target.value))} />
          </div>
        )
      })}
    </div>
  )
}
