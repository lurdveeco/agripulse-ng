/**
 * Open-Meteo forecast: URL builder, response parser, offline seasonal
 * estimate, and the demo "force rain" override. Pure.
 */
import { addHoursLocal, hourOf, type HourForecast } from './sprayWindow'

export interface CurrentWeather {
  time: string
  tempC: number
  humidityPct: number
  windKmh: number
  /** Rain chance for the current hour, %; null if unknown */
  precipProb: number | null
}

export interface Forecast {
  current: CurrentWeather
  hours: HourForecast[]
  /** Index of the current hour in `hours` */
  nowIndex: number
  source: 'open-meteo' | 'seasonal'
  /** Label shown under the planner */
  sourceLabel: string
  /** Local observation time "YYYY-MM-DDTHH:mm" */
  observedAt: string
  /** True when rain was injected for the demo */
  rainForced?: boolean
}

export function openMeteoUrl(lat: number, lon: number): string {
  const f = (n: number) => n.toFixed(2)
  return (
    `https://api.open-meteo.com/v1/forecast?latitude=${f(lat)}&longitude=${f(lon)}` +
    `&current=temperature_2m,relative_humidity_2m,wind_speed_10m` +
    `&hourly=precipitation_probability,wind_speed_10m,temperature_2m` +
    `&forecast_days=2&timezone=Africa%2FLagos`
  )
}

const n = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d)

/** Parse the Open-Meteo JSON. Throws if the shape is wrong (caller falls back). */
export function parseOpenMeteo(json: unknown): Forecast {
  const j = json as {
    current?: { time?: string; temperature_2m?: number; relative_humidity_2m?: number; wind_speed_10m?: number }
    hourly?: { time?: string[]; precipitation_probability?: (number | null)[]; wind_speed_10m?: (number | null)[]; temperature_2m?: (number | null)[] }
  }
  const h = j?.hourly
  if (!h?.time?.length || !j.current?.time) throw new Error('Unexpected Open-Meteo response')
  const hours: HourForecast[] = h.time.map((time, i) => ({
    time,
    precipProb: h.precipitation_probability?.[i] ?? null,
    windKmh: n(h.wind_speed_10m?.[i]),
    tempC: n(h.temperature_2m?.[i]),
  }))
  const curTime = j.current.time
  const hourKey = curTime.slice(0, 13)
  let nowIndex = hours.findIndex((x) => x.time.slice(0, 13) === hourKey)
  if (nowIndex < 0) nowIndex = 0
  return {
    current: {
      time: curTime,
      tempC: n(j.current.temperature_2m),
      humidityPct: n(j.current.relative_humidity_2m),
      windKmh: n(j.current.wind_speed_10m),
      precipProb: hours[nowIndex].precipProb,
    },
    hours,
    nowIndex,
    source: 'open-meteo',
    sourceLabel: 'Open-Meteo live forecast',
    observedAt: curTime,
  }
}

/**
 * Offline seasonal estimate for Kwara in the dry (harmattan) season:
 * dry, warm afternoons, cool mornings, light to moderate wind.
 * `nowLocal` is "YYYY-MM-DDTHH:mm" in Africa/Lagos.
 */
export function seasonalForecast(nowLocal: string): Forecast {
  const day0 = `${nowLocal.slice(0, 10)}T00:00`
  const hours: HourForecast[] = Array.from({ length: 48 }, (_, i) => {
    const time = addHoursLocal(day0, i)
    const h = hourOf(time)
    // Temperature: low ~20°C at 06:00, high ~33°C at 15:00
    const tempC = Math.round((26.5 + 6.5 * Math.cos(((h - 15) / 24) * 2 * Math.PI)) * 10) / 10
    // Wind picks up in the afternoon
    const windKmh = Math.round((9 + 4 * Math.sin(((h - 9) / 24) * 2 * Math.PI)) * 10) / 10
    const precipProb = h >= 13 && h <= 17 ? 5 : 0
    return { time, precipProb, windKmh, tempC }
  })
  const nowIndex = Math.min(47, hourOf(nowLocal))
  const cur = hours[nowIndex]
  return {
    current: { time: nowLocal, tempC: cur.tempC, humidityPct: 35, windKmh: cur.windKmh, precipProb: cur.precipProb },
    hours,
    nowIndex,
    source: 'seasonal',
    sourceLabel: 'Seasonal estimate (offline) · Kwara, dry season',
    observedAt: nowLocal,
  }
}

/**
 * Demo: inject rain (70%) from the next hour until 18:00 today (at least 3 h),
 * so the agent must re-plan to the next safe window.
 */
export function forceRain(f: Forecast, pct = 70): Forecast {
  const start = f.nowIndex + 1
  const endOfDay = f.hours.findIndex((h, i) => i > f.nowIndex && hourOf(h.time) >= 19)
  const end = Math.max(start + 3, endOfDay < 0 ? start + 3 : endOfDay)
  const hours = f.hours.map((h, i) => (i >= start && i < end ? { ...h, precipProb: Math.max(h.precipProb ?? 0, pct) } : h))
  return { ...f, hours, rainForced: true, current: { ...f.current } }
}
