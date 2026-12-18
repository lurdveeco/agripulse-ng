/**
 * Outbreak radar and extension-officer helpers. Pure.
 */
import { countNearbyRecent, type LatLon } from './geo'

export type Severity = 'Low' | 'Moderate' | 'Critical'

export interface RadarReport extends LatLon {
  id: string
  createdAtMs: number
  crop: string
  lga: string
  state: string
  disease: string
  severity: Severity
  confidence: number
  status: 'received' | 'visited'
  sample: boolean
}

export const SEVERITY_COLOR: Record<Severity, string> = { Low: '#10B981', Moderate: '#F59E0B', Critical: '#EF4444' }

export const WARNING_RADIUS_KM = 30
export const WARNING_DAYS = 7
/** Show the early warning from this many nearby reports. */
export const WARNING_MIN = 2

/** Add or replace reports by id; newest first. */
export function mergeReports(current: RadarReport[], incoming: RadarReport[]): RadarReport[] {
  const byId = new Map(current.map((r) => [r.id, r]))
  for (const r of incoming) byId.set(r.id, { ...byId.get(r.id), ...r })
  return [...byId.values()].sort((a, b) => b.createdAtMs - a.createdAtMs)
}

export interface EarlyWarning {
  count: number
  show: boolean
  message: string
}

/** "⚠ 4 Fall Armyworm reports within 30 km in 7 days — scout your maize today." */
export function earlyWarning(from: LatLon, reports: RadarReport[], disease: string, crop: string, nowMs: number): EarlyWarning {
  const same = reports.filter((r) => r.disease === disease)
  const count = countNearbyRecent(from, same, WARNING_RADIUS_KM, nowMs - WARNING_DAYS * 86_400_000)
  return {
    count,
    show: count >= WARNING_MIN,
    message: `⚠ ${count} ${disease} report${count === 1 ? '' : 's'} within ${WARNING_RADIUS_KM} km in ${WARNING_DAYS} days — scout your ${crop.toLowerCase()} today.`,
  }
}

export interface LgaGroup {
  lga: string
  reports: RadarReport[]
  open: number
  critical: number
}

/** Officer view: filter by severity (and optionally open only), group by LGA, busiest first. */
export function groupByLga(reports: RadarReport[], severity: Severity | 'All', openOnly = false): LgaGroup[] {
  const groups = new Map<string, RadarReport[]>()
  for (const r of reports) {
    if (severity !== 'All' && r.severity !== severity) continue
    if (openOnly && r.status === 'visited') continue
    groups.set(r.lga, [...(groups.get(r.lga) ?? []), r])
  }
  return [...groups.entries()]
    .map(([lga, rs]) => ({
      lga,
      reports: rs.sort((a, b) => b.createdAtMs - a.createdAtMs),
      open: rs.filter((r) => r.status === 'received').length,
      critical: rs.filter((r) => r.severity === 'Critical').length,
    }))
    .sort((a, b) => b.open - a.open || b.critical - a.critical || a.lga.localeCompare(b.lga))
}

/** "3 h ago", "2 d ago". */
export function timeAgo(ms: number, nowMs: number): string {
  const m = Math.max(0, Math.floor((nowMs - ms) / 60_000))
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} h ago`
  return `${Math.round(h / 24)} d ago`
}
