import { describe, expect, it } from 'vitest'
import { degrees, guessIcon, keepDayFields, splitDayLabel, toWeatherDays, weatherItemSchema } from './weather'

describe('guessIcon', () => {
  it('picks the icon from words in the forecast', () => {
    expect(guessIcon('Excitement building, a warm front of love')).toBe('hearts')
    expect(guessIcon('Showers of happy tears, 100% chance of "I do"')).toBe('rain')
    expect(guessIcon('Newlywed glow, bright days ahead')).toBe('sun')
    expect(guessIcon('Thunderous applause')).toBe('storm')
    expect(guessIcon('Light flurries of confetti')).toBe('snow')
    expect(guessIcon('Partly nervous')).toBe('partly-cloudy')
    expect(guessIcon('Overcast with in-laws')).toBe('cloud')
  })
  it('falls back to sun when no word matches', () => {
    expect(guessIcon('Donut crumbs')).toBe('sun')
  })
})

describe('toWeatherDays', () => {
  it('reads plain old items and splits the day from the date', () => {
    expect(toWeatherDays([{ label: 'Fri Jan 15', text: 'A warm front of love' }])).toEqual([
      { day: 'Fri', date: 'Jan 15', text: 'A warm front of love', icon: 'hearts', high: '', low: '' },
    ])
  })
  it('keeps a known icon and temperatures, and replaces an unknown icon with a guess', () => {
    const [a, b] = toWeatherDays([
      { label: 'Sat', text: 'Glow', icon: 'snow', high: 72, low: '58' },
      { label: 'Sun', text: 'Showers', icon: 'tornado' },
    ])
    expect(a).toMatchObject({ icon: 'snow', high: '72', low: '58', date: '' })
    expect(b.icon).toBe('rain')
  })
  it('does not shorten long forecast text', () => {
    const text = 'x'.repeat(1_500)
    expect(toWeatherDays([{ label: 'Fri', text }])[0].text).toBe(text)
  })
  it('drops junk and keeps at most five days', () => {
    const many = Array.from({ length: 7 }, (_, i) => ({ label: `D${i}`, text: 'Sun' }))
    expect(toWeatherDays([null, 'x', { label: '', text: '' }, ...many])).toHaveLength(5)
    expect(toWeatherDays('nope')).toEqual([])
  })
})

describe('helpers', () => {
  it('splits labels with a comma', () => {
    expect(splitDayLabel('Friday, Jan. 15')).toEqual({ day: 'Friday', date: 'Jan. 15' })
  })
  it('adds a degree sign to bare numbers only', () => {
    expect(degrees('72')).toBe('72°')
    expect(degrees('Hot')).toBe('Hot')
  })
  it('keeps icon and temperatures by position when lines are retyped', () => {
    const prev = [{ label: 'Fri', text: 'old', icon: 'rain', high: '70' }]
    expect(keepDayFields([{ label: 'Fri', text: 'new' }, { label: 'Sat', text: 'x' }], prev)).toEqual([
      { label: 'Fri', text: 'new', icon: 'rain', high: '70' }, { label: 'Sat', text: 'x' },
    ])
  })
})

describe('weatherItemSchema', () => {
  it('accepts plain items and the optional fields', () => {
    expect(weatherItemSchema.safeParse({ label: 'Fri', text: 'Sun' }).success).toBe(true)
    expect(weatherItemSchema.safeParse({ label: 'Fri', text: 'Sun', icon: 'hearts', high: 72, low: '58' }).success).toBe(true)
  })
  it('refuses oversized fields', () => {
    expect(weatherItemSchema.safeParse({ label: 'Fri', text: 'Sun', high: 'x'.repeat(13) }).success).toBe(false)
    expect(weatherItemSchema.safeParse({ label: 'Fri', text: 'Sun', icon: 'x'.repeat(41) }).success).toBe(false)
  })
})
