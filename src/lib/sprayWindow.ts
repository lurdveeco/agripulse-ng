/**
 * Spray-window planning. Pure: the forecast and the current hour index are
 * passed in, nothing reads the clock or the network.
 *
 * Times are Open-Meteo local strings ("2026-12-18T07:00", timezone Africa/Lagos).
 */

export interface HourForecast {
  /** Local time, "YYYY-MM-DDTHH:mm" */
  time: string
  /** Precipitation probability, %; null when the forecast has no value for this hour */
  precipProb: number | null
  /** Wind speed at 10 m, km/h */
  windKmh: number
  /** Air temperature, °C */
  tempC: number
}

export type HourRating = 'safe' | 'marginal' | 'unsafe'

export interface RatedHour extends HourForecast {
  rating: HourRating
  reasons: string[]
}

export interface SprayWindow {
  startIndex: number
  /** Local start time, "YYYY-MM-DDTHH:mm" */
  start: string
  /** Local end time (exclusive), "YYYY-MM-DDTHH:mm" */
  end: string
  durationH: number
}

export interface SprayPlan {
  rated: RatedHour[]
  /** Rain ≥ 40% within the next 3 h from now */
  rainRisk: boolean
  /** The earliest safe window starting now or later, or null if none in the forecast */
  window: SprayWindow | null
  /** True when the window starts right now */
  safeNow: boolean
}

/** Unsafe thresholds from the spec, plus softer "marginal" thresholds. */
export const SPRAY_RULES = {
  rainUnsafePct: 40,
  rainMarginalPct: 20,
  rainLookaheadH: 3,
  windUnsafeKmh: 20,
  windMarginalKmh: 15,
  tempUnsafeC: 34,
  tempMarginalC: 31,
  /**
   * Night is hour < nightEndHour or hour >= nightStartHour.
   * Ilorin sunrise in December is about 06:45, so 06:00 is still dark.
   */
  nightStartHour: 19,
  nightEndHour: 7,
} as const

/** Local hour (0–23) from "YYYY-MM-DDTHH:mm". */
export function hourOf(time: string): number {
  const h = Number(time.slice(11, 13))
  return Number.isFinite(h) ? h : 0
}

export function isNight(time: string): boolean {
  const h = hourOf(time)
  return h < SPRAY_RULES.nightEndHour || h >= SPRAY_RULES.nightStartHour
}

/**
 * Highest rain chance in the hours [index, index + lookahead).
 * Null (unknown) if any of those hours has no rain value, unless a known hour is already unsafe.
 */
export function maxRainAhead(
  hours: HourForecast[],
  index: number,
  lookaheadH: number = SPRAY_RULES.rainLookaheadH,
): number | null {
  let max = 0
  let unknown = false
  for (let i = index; i < Math.min(hours.length, index + lookaheadH); i++) {
    const p = hours[i].precipProb
    if (p === null) unknown = true
    else max = Math.max(max, p)
  }
  return unknown && max < SPRAY_RULES.rainUnsafePct ? null : max
}

/** Rate one hour. Rain is judged over the next 3 h, because rain soon after spraying washes it off. */
export function rateHour(hours: HourForecast[], index: number): RatedHour {
  const h = hours[index]
  const rain = maxRainAhead(hours, index)
  const unsafe: string[] = []
  const marginal: string[] = []

  // Unknown rain is never "safe", so no spray window is built on missing data.
  if (rain === null) marginal.push('rain forecast missing')
  else if (rain >= SPRAY_RULES.rainUnsafePct) unsafe.push(`rain ${rain}% within 3 h`)
  else if (rain >= SPRAY_RULES.rainMarginalPct) marginal.push(`rain ${rain}% within 3 h`)

  if (h.windKmh >= SPRAY_RULES.windUnsafeKmh) unsafe.push(`wind ${h.windKmh} km/h`)
  else if (h.windKmh >= SPRAY_RULES.windMarginalKmh) marginal.push(`wind ${h.windKmh} km/h`)

  if (h.tempC > SPRAY_RULES.tempUnsafeC) unsafe.push(`temperature ${h.tempC}°C`)
  else if (h.tempC >= SPRAY_RULES.tempMarginalC) marginal.push(`temperature ${h.tempC}°C`)

  if (isNight(h.time)) unsafe.push('night')

  if (unsafe.length) return { ...h, rating: 'unsafe', reasons: unsafe }
  if (marginal.length) return { ...h, rating: 'marginal', reasons: marginal }
  return { ...h, rating: 'safe', reasons: [] }
}

export function rateHours(hours: HourForecast[]): RatedHour[] {
  return hours.map((_, i) => rateHour(hours, i))
}

/** True if rain ≥ 40% appears within the next 3 h from `fromIndex`. */
export function hasRainRisk(hours: HourForecast[], fromIndex = 0): boolean {
  return (maxRainAhead(hours, fromIndex) ?? 0) >= SPRAY_RULES.rainUnsafePct
}

/** Add whole hours to a local "YYYY-MM-DDTHH:mm" string, without time zones. */
export function addHoursLocal(time: string, n: number): string {
  const [datePart, timePart = '00:00'] = time.split('T')
  const [y, mo, d] = datePart.split('-').map(Number)
  const [hh, mm] = timePart.split(':').map(Number)
  const t = new Date(Date.UTC(y, mo - 1, d, hh, mm) + n * 3_600_000)
  const p = (x: number) => String(x).padStart(2, '0')
  return `${t.getUTCFullYear()}-${p(t.getUTCMonth() + 1)}-${p(t.getUTCDate())}T${p(t.getUTCHours())}:${p(t.getUTCMinutes())}`
}

/**
 * The earliest block of `durationH` consecutive SAFE hours starting at or after
 * `fromIndex`. Returns null if the forecast has none.
 */
export function findSprayWindow(
  hours: HourForecast[],
  fromIndex = 0,
  durationH = 2,
): SprayWindow | null {
  if (durationH < 1) return null
  const rated = rateHours(hours)
  for (let i = Math.max(0, fromIndex); i + durationH <= rated.length; i++) {
    let ok = true
    for (let k = i; k < i + durationH; k++) {
      if (rated[k].rating !== 'safe') {
        ok = false
        break
      }
    }
    if (ok) {
      return {
        startIndex: i,
        start: rated[i].time,
        end: addHoursLocal(rated[i].time, durationH),
        durationH,
      }
    }
  }
  return null
}

/** Full plan for the banner and the Agent Brain. */
export function planSpray(hours: HourForecast[], nowIndex = 0): SprayPlan {
  const window = findSprayWindow(hours, nowIndex)
  return {
    rated: rateHours(hours),
    rainRisk: hasRainRisk(hours, nowIndex),
    window,
    safeNow: window !== null && window.startIndex === nowIndex,
  }
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** "Today 15:00–17:00", "Tomorrow 07:00–09:00" or "Sat 07:00–09:00". */
export function formatWindowLabel(window: SprayWindow, nowTime: string): string {
  const day = window.start.slice(0, 10)
  const today = nowTime.slice(0, 10)
  const tomorrow = addHoursLocal(`${today}T00:00`, 24).slice(0, 10)
  let dayLabel: string
  if (day === today) dayLabel = 'Today'
  else if (day === tomorrow) dayLabel = 'Tomorrow'
  else {
    const [y, m, d] = day.split('-').map(Number)
    dayLabel = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
  }
  return `${dayLabel} ${window.start.slice(11, 16)}–${window.end.slice(11, 16)}`
}
