import { describe, expect, it } from 'vitest'
import {
  addHoursLocal,
  findSprayWindow,
  formatWindowLabel,
  hasRainRisk,
  maxRainAhead,
  planSpray,
  rateHour,
  type HourForecast,
} from './sprayWindow'

/** 48 calm, dry, mild hours from 2026-12-18T00:00, with optional overrides by index. */
function forecast(overrides: Record<number, Partial<HourForecast>> = {}, n = 48): HourForecast[] {
  return Array.from({ length: n }, (_, i) => ({
    time: addHoursLocal('2026-12-18T00:00', i),
    precipProb: 0,
    windKmh: 8,
    tempC: 26,
    ...overrides[i],
  }))
}

describe('rateHour rules', () => {
  it('a calm dry daytime hour is safe', () => {
    expect(rateHour(forecast(), 8).rating).toBe('safe')
  })

  it('rain ≥ 40% within the next 3 h makes it unsafe', () => {
    const hours = forecast({ 10: { precipProb: 40 } })
    expect(rateHour(hours, 8).rating).toBe('unsafe') // rain 2 h ahead
    expect(rateHour(hours, 8).reasons[0]).toContain('rain 40%')
    expect(rateHour(hours, 7).rating).toBe('safe') // rain is 3 h ahead: outside [7, 10)
  })

  it('missing rain data is unknown: never safe, never a spray window', () => {
    const hours = forecast({ 9: { precipProb: null } })
    expect(maxRainAhead(hours, 8)).toBeNull()
    expect(rateHour(hours, 8)).toMatchObject({ rating: 'marginal', reasons: ['rain forecast missing'] })
    const none = forecast().map((h) => ({ ...h, precipProb: null }))
    expect(planSpray(none, 8)).toMatchObject({ safeNow: false, window: null })
  })

  it('known rain still counts when a nearby hour is missing', () => {
    expect(maxRainAhead(forecast({ 9: { precipProb: null }, 10: { precipProb: 70 } }), 8)).toBe(70)
  })

  it('rain at 39% is only marginal', () => {
    expect(rateHour(forecast({ 8: { precipProb: 39 } }), 8).rating).toBe('marginal')
  })

  it('wind ≥ 20 km/h is unsafe, 15–19 is marginal', () => {
    expect(rateHour(forecast({ 8: { windKmh: 20 } }), 8).rating).toBe('unsafe')
    expect(rateHour(forecast({ 8: { windKmh: 19.9 } }), 8).rating).toBe('marginal')
  })

  it('temperature above 34°C is unsafe, exactly 34 is not', () => {
    expect(rateHour(forecast({ 14: { tempC: 34.1 } }), 14).rating).toBe('unsafe')
    expect(rateHour(forecast({ 14: { tempC: 34 } }), 14).rating).toBe('marginal')
  })

  it('night hours (19:00–06:59) are unsafe', () => {
    const hours = forecast()
    expect(rateHour(hours, 19).rating).toBe('unsafe')
    expect(rateHour(hours, 6).rating).toBe('unsafe')
    expect(rateHour(hours, 7).rating).toBe('safe')
    expect(rateHour(hours, 18).rating).toBe('safe')
    expect(rateHour(hours, 22).reasons).toContain('night')
  })
})

describe('findSprayWindow', () => {
  it('picks the earliest safe 2-hour block', () => {
    const w = findSprayWindow(forecast(), 0)
    expect(w).toEqual({
      startIndex: 7,
      start: '2026-12-18T07:00',
      end: '2026-12-18T09:00',
      durationH: 2,
    })
  })

  it('starts searching from the given hour', () => {
    expect(findSprayWindow(forecast(), 10)?.start).toBe('2026-12-18T10:00')
  })

  it('needs both hours safe, not just one', () => {
    // 10:00 safe, 11:00 windy → first block is 12:00–14:00
    const w = findSprayWindow(forecast({ 11: { windKmh: 25 } }), 10)
    expect(w?.start).toBe('2026-12-18T12:00')
  })

  it('re-plans to the next day when rain covers the rest of today', () => {
    const wet: Record<number, Partial<HourForecast>> = {}
    for (let i = 12; i <= 19; i++) wet[i] = { precipProb: 70 }
    const w = findSprayWindow(forecast(wet), 12)
    expect(w?.start).toBe('2026-12-19T07:00')
    expect(w?.end).toBe('2026-12-19T09:00')
  })

  it('returns null when there is no safe block', () => {
    const windy: Record<number, Partial<HourForecast>> = {}
    for (let i = 0; i < 48; i++) windy[i] = { windKmh: 22 }
    expect(findSprayWindow(forecast(windy))).toBeNull()
  })

  it('returns null for an empty forecast', () => {
    expect(findSprayWindow([])).toBeNull()
  })
})

describe('planSpray and rain risk', () => {
  it('safe now when the window starts at the current hour', () => {
    const plan = planSpray(forecast(), 9)
    expect(plan.safeNow).toBe(true)
    expect(plan.rainRisk).toBe(false)
    expect(plan.rated).toHaveLength(48)
  })

  it('flags rain risk and moves the window when rain is due within 3 h', () => {
    const hours = forecast({ 10: { precipProb: 60 }, 11: { precipProb: 55 } })
    expect(hasRainRisk(hours, 9)).toBe(true)
    const plan = planSpray(hours, 9)
    expect(plan.rainRisk).toBe(true)
    expect(plan.safeNow).toBe(false)
    expect(plan.window?.start).toBe('2026-12-18T12:00')
  })
})

describe('time helpers', () => {
  it('adds hours across midnight and month ends', () => {
    expect(addHoursLocal('2026-12-18T23:00', 2)).toBe('2026-12-19T01:00')
    expect(addHoursLocal('2026-12-31T23:00', 1)).toBe('2027-01-01T00:00')
  })

  it('labels windows as Today, Tomorrow or a weekday', () => {
    const now = '2026-12-18T14:00'
    const w = (start: string) => ({ startIndex: 0, start, end: addHoursLocal(start, 2), durationH: 2 })
    expect(formatWindowLabel(w('2026-12-18T15:00'), now)).toBe('Today 15:00–17:00')
    expect(formatWindowLabel(w('2026-12-19T07:00'), now)).toBe('Tomorrow 07:00–09:00')
    expect(formatWindowLabel(w('2026-12-20T07:00'), now)).toBe('Sun 07:00–09:00')
  })
})
