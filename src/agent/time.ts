/** Clock helpers (impure: read the real time). */

/** Current local time in Africa/Lagos as "YYYY-MM-DDTHH:mm". */
export function lagosNowLocal(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Lagos',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00'
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`
}

/** "13:04:27" in Lagos time, for Agent Brain timestamps. */
export function clockTime(ms: number): string {
  return new Date(ms).toLocaleTimeString('en-GB', { timeZone: 'Africa/Lagos', hour12: false })
}

/** "412 ms" or "1.2 s" */
export function formatDuration(ms: number): string {
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`
}

/** "Wed 23 Dec 2026" from "YYYY-MM-DD..." */
export function formatDay(localIso: string): string {
  const [y, m, d] = localIso.slice(0, 10).split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
