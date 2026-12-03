import type { ReactNode } from 'react'
import type { WeatherIcon } from '@/domain/weather'

/** Pure black ink on the paper: strokes and fills use the ink colour, clouds are filled with paper so they hide what is behind. */
const INK = 'var(--gz-ink, #000)'
const PAPER = 'var(--gz-paper, #fff)'

const CLOUD = 'M10 30 a6 6 0 0 1 0-12 a8 8 0 0 1 15-3 a6.5 6.5 0 0 1 6 15 z'
const LOW_CLOUD = 'M10 25 a5.5 5.5 0 0 1 0-11 a8 8 0 0 1 15-3 a6 6 0 0 1 6 14 z'

function Sun({ cx = 20, cy = 20, r = 7, ray = 6 }: { cx?: number; cy?: number; r?: number; ray?: number }) {
  const rays = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4
    const x = (d: number) => (cx + Math.cos(a) * d).toFixed(2)
    const y = (d: number) => (cy + Math.sin(a) * d).toFixed(2)
    return <line key={i} x1={x(r + 2.5)} y1={y(r + 2.5)} x2={x(r + 2.5 + ray)} y2={y(r + 2.5 + ray)} />
  })
  return <g><circle cx={cx} cy={cy} r={r} fill={INK} />{rays}</g>
}

const Cloud = ({ d = CLOUD }: { d?: string }) => <path d={d} fill={PAPER} />

const Heart = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 3 C0 -1 -6 -2 -6 2.5 C-6 6 0 9 0 11 C0 9 6 6 6 2.5 C6 -2 0 -1 0 3 z" fill={INK} stroke="none" />
)

const DRAWINGS: Record<WeatherIcon, ReactNode> = {
  sun: <Sun />,
  'partly-cloudy': <><Sun cx={14} cy={14} r={5.5} ray={4} /><Cloud d="M13 33 a6 6 0 0 1 0-12 a8 8 0 0 1 15-3 a6.5 6.5 0 0 1 6 15 z" /></>,
  cloud: <Cloud />,
  rain: <><Cloud d={LOW_CLOUD} />{[12, 19, 26].map((x) => <line key={x} x1={x} y1={29} x2={x - 2.5} y2={36} />)}</>,
  snow: <><Cloud d={LOW_CLOUD} />{[12, 20, 28].map((x, i) => (
    <g key={x} transform={`translate(${x} ${i === 1 ? 34 : 31})`}><line x1={-2.5} y1={0} x2={2.5} y2={0} /><line x1={-1.3} y1={-2.2} x2={1.3} y2={2.2} /><line x1={-1.3} y1={2.2} x2={1.3} y2={-2.2} /></g>
  ))}</>,
  storm: <><Cloud d={LOW_CLOUD} /><path d="M21 24 L15 32 L20 32 L17 39 L26 29 L21 29 L24 24 z" fill={INK} /></>,
  hearts: <><Heart x={20} y={14} s={1.5} /><Heart x={9} y={7} s={0.8} /><Heart x={31} y={6} s={0.9} /></>,
}

const NAMES: Record<WeatherIcon, string> = {
  sun: 'Sunny', 'partly-cloudy': 'Partly cloudy', cloud: 'Cloudy', rain: 'Showers', snow: 'Snow', storm: 'Storms', hearts: 'Love in the air',
}

export function WeatherIconSvg({ icon }: { icon: WeatherIcon }) {
  return (
    <svg className="gz-wx-icon" viewBox="0 0 40 40" role="img" aria-label={NAMES[icon]} data-icon={icon}
      fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {DRAWINGS[icon]}
    </svg>
  )
}
