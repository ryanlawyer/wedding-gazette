import type { Extra } from '@/domain/content'
import { degrees, toWeatherDays, type WeatherDay } from '@/domain/weather'
import { WeatherIconSvg } from './weatherIcons'

/** Narrowest a day panel gets before the strip wraps, in inches. */
const MIN_PANEL_IN = 1.05
const DEFAULT_TITLE = 'The Weather Outlook'

/** How many day panels sit side by side in a box this wide: all of them when they fit, one per row when narrow. */
export function weatherColumns(boxWidthIn: number, days: number): number {
  const fit = Math.floor(Math.max(0, boxWidthIn - 0.15) / MIN_PANEL_IN)
  return Math.max(1, Math.min(days, fit))
}

function DayPanel({ day }: { day: WeatherDay }) {
  const temps = [day.high && `Hi ${degrees(day.high)}`, day.low && `Lo ${degrees(day.low)}`].filter(Boolean).join(' · ')
  return (
    <div className="gz-wx-day">
      <div className="gz-wx-when">
        <div className="gz-wx-dayname">{day.day}</div>
        {day.date && <div className="gz-wx-date">{day.date}</div>}
      </div>
      <WeatherIconSvg icon={day.icon} />
      <div className="gz-wx-what">
        {temps && <div className="gz-wx-temps">{temps}</div>}
        {day.text && <div className="gz-wx-text">{day.text}</div>}
      </div>
    </div>
  )
}

/** A newspaper forecast strip: a black title bar over one panel per day. */
export function WeatherExtra({ extra, boxWidthIn }: { extra: Extra; boxWidthIn: number }) {
  const raw = typeof extra.data.title === 'string' ? extra.data.title.trim() : ''
  const title = raw && raw.toLowerCase() !== 'weather' ? raw : DEFAULT_TITLE
  const days = toWeatherDays(extra.data.items)
  const cols = weatherColumns(boxWidthIn, days.length)
  const stacked = cols === 1 && days.length > 1
  return (
    <div className={`gz-extra gz-extra-weather gz-wx${stacked ? ' gz-wx-stacked' : ''}`}>
      <div className="gz-wx-title">{title}</div>
      {days.length === 0
        ? <p className="gz-wx-empty">Add one line per day, for example “Fri Jan 15: Sunny and warm”.</p>
        : (
          <div className="gz-wx-days" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {days.map((d, i) => <DayPanel key={i} day={d} />)}
          </div>
        )}
    </div>
  )
}
