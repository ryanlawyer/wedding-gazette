import { z } from 'zod'

/** The icons a weather extra can draw for a day. */
export const WEATHER_ICONS = ['sun', 'partly-cloudy', 'cloud', 'rain', 'snow', 'storm', 'hearts'] as const
export type WeatherIcon = (typeof WEATHER_ICONS)[number]

export const WEATHER_MAX_DAYS = 5
/** Title of a new weather extra, and what the title bar shows when the title is empty. */
export const DEFAULT_WEATHER_TITLE = 'The Weather Outlook'

/** One stored weather line: the plain extra item plus optional icon and temperatures. */
export const weatherItemSchema = z.object({
  label: z.string().max(200),
  text: z.string().max(1_000),
  icon: z.string().max(40).optional().describe(`Weather only: one of ${WEATHER_ICONS.join(', ')}. Left out or unknown, it is chosen from the text.`),
  high: z.union([z.string().max(12), z.number()]).optional().describe('Weather only: the high temperature, for example 72'),
  low: z.union([z.string().max(12), z.number()]).optional().describe('Weather only: the low temperature, for example 58'),
})

export interface WeatherDay {
  day: string
  date: string
  icon: WeatherIcon
  high: string
  low: string
  text: string
}

/** Words in the forecast text that pick an icon, checked in this order. */
const ICON_WORDS: [WeatherIcon, RegExp][] = [
  ['storm', /storm|thunder|lightning/i],
  ['snow', /snow|flurr|blizzard|sleet|frost/i],
  ['rain', /shower|rain|tear|drizzle|downpour|wet/i],
  ['hearts', /love|heart|romance|kiss|cupid/i],
  ['partly-cloudy', /partly|mixed|some sun/i],
  ['cloud', /cloud|overcast|fog|gr[ae]y/i],
  ['sun', /sun|glow|bright|clear|warm|hot|fair/i],
]

export const isWeatherIcon = (v: unknown): v is WeatherIcon => typeof v === 'string' && (WEATHER_ICONS as readonly string[]).includes(v)

/** The icon a forecast text suggests; sun when no word matches. */
export function guessIcon(text: string): WeatherIcon {
  return ICON_WORDS.find(([, re]) => re.test(text))?.[0] ?? 'sun'
}

/** Stored text is shown in full (the editor and tools set the limits); numbers become whole-number strings. */
const str = (v: unknown): string =>
  typeof v === 'string' ? v.trim() : typeof v === 'number' && Number.isFinite(v) ? String(Math.round(v)) : ''

/** "Fri Jan 15" or "Friday, Jan. 15" → day "Fri", date "Jan 15". */
export function splitDayLabel(label: string): { day: string; date: string } {
  const m = /^\s*([^,\s]+)[,\s]+(.*)$/.exec(label)
  return m ? { day: m[1], date: m[2].trim() } : { day: label.trim(), date: '' }
}

/** Reads stored extra items into at most five forecast days. Anything malformed is dropped or defaulted. */
export function toWeatherDays(items: unknown): WeatherDay[] {
  if (!Array.isArray(items)) return []
  return items
    .filter((it): it is Record<string, unknown> => typeof it === 'object' && it !== null)
    .map((it) => {
      const text = str(it.text)
      const { day, date } = splitDayLabel(str(it.label))
      return { day, date, text, icon: isWeatherIcon(it.icon) ? it.icon : guessIcon(text), high: str(it.high), low: str(it.low) }
    })
    .filter((d) => d.day || d.text)
    .slice(0, WEATHER_MAX_DAYS)
}

/** Adds a degree sign to a bare number: "72" → "72°"; other text is kept as typed. */
export const degrees = (t: string): string => (/^-?\d+$/.test(t) ? `${t}°` : t)

/** Keep each line's icon and temperatures (by position) when the lines text is edited. */
export function keepDayFields<T extends object>(next: T[], prev: unknown): T[] {
  if (!Array.isArray(prev)) return next
  return next.map((item, i) => {
    const old = prev[i] as Record<string, unknown> | undefined
    if (!old || typeof old !== 'object') return item
    const kept = Object.fromEntries(['icon', 'high', 'low'].filter((k) => old[k] !== undefined).map((k) => [k, old[k]]))
    return { ...kept, ...item }
  })
}
