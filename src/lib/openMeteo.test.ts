import { describe, expect, it } from 'vitest'
import { forceRain, openMeteoUrl, parseOpenMeteo, seasonalForecast } from './openMeteo'
import { addHoursLocal, planSpray } from './sprayWindow'

const sampleJson = {
  current: { time: '2026-12-18T10:15', temperature_2m: 29.4, relative_humidity_2m: 31, wind_speed_10m: 9.7 },
  hourly: {
    time: Array.from({ length: 48 }, (_, i) => addHoursLocal('2026-12-18T00:00', i)),
    precipitation_probability: Array.from({ length: 48 }, (_, i) => (i === 3 ? null : 0)),
    wind_speed_10m: Array.from({ length: 48 }, () => 8),
    temperature_2m: Array.from({ length: 48 }, () => 27),
  },
}

describe('Open-Meteo', () => {
  it('builds the spec URL', () => {
    expect(openMeteoUrl(8.48, 4.55)).toBe(
      'https://api.open-meteo.com/v1/forecast?latitude=8.48&longitude=4.55&current=temperature_2m,relative_humidity_2m,wind_speed_10m&hourly=precipitation_probability,wind_speed_10m,temperature_2m&forecast_days=2&timezone=Africa%2FLagos',
    )
  })

  it('parses hours, finds the current hour, keeps missing rain as unknown', () => {
    const f = parseOpenMeteo(sampleJson)
    expect(f.hours).toHaveLength(48)
    expect(f.nowIndex).toBe(10)
    expect(f.current.tempC).toBe(29.4)
    expect(f.current.humidityPct).toBe(31)
    expect(f.hours[3].precipProb).toBeNull()
    expect(f.source).toBe('open-meteo')
  })

  it('throws on a bad response so the caller can fall back', () => {
    expect(() => parseOpenMeteo({ error: true })).toThrow()
  })
})

describe('seasonal estimate', () => {
  it('gives 48 dry hours with a warm afternoon and cool morning', () => {
    const f = seasonalForecast('2026-12-18T10:20')
    expect(f.hours).toHaveLength(48)
    expect(f.nowIndex).toBe(10)
    expect(f.source).toBe('seasonal')
    const t6 = f.hours[6].tempC
    const t15 = f.hours[15].tempC
    expect(t15).toBeGreaterThan(t6)
    expect(Math.max(...f.hours.map((h) => h.precipProb ?? 100))).toBeLessThan(40)
  })
})

describe('forceRain', () => {
  it('makes the agent re-plan to tomorrow 07:00–09:00', () => {
    const f = forceRain(seasonalForecast('2026-12-18T10:20'))
    const plan = planSpray(f.hours, f.nowIndex)
    expect(f.rainForced).toBe(true)
    expect(plan.rainRisk).toBe(true)
    expect(plan.safeNow).toBe(false)
    expect(plan.window?.start).toBe('2026-12-19T07:00')
    expect(plan.window?.end).toBe('2026-12-19T09:00')
  })
})
