import { describe, expect, it } from 'vitest'
import { sampleReports } from '../data/sampleReports'
import { placeById } from '../data/places'
import { earlyWarning, groupByLga, mergeReports, timeAgo, type RadarReport } from './radar'

const NOW = Date.parse('2026-12-18T12:00:00Z')
const reports: RadarReport[] = sampleReports(NOW)

describe('radar helpers', () => {
  it('early warning counts same-disease reports within 30 km in 7 days', () => {
    const w = earlyWarning(placeById('ilorin-west'), reports, 'Fall Armyworm', 'Maize', NOW)
    // Ilorin West, Ilorin South, Asa, Ilorin East are within 30 km and under 7 days old
    expect(w.count).toBe(4)
    expect(w.show).toBe(true)
    expect(w.message).toBe('⚠ 4 Fall Armyworm reports within 30 km in 7 days — scout your maize today.')
  })

  it('no warning far from outbreaks or for other diseases', () => {
    expect(earlyWarning(placeById('kano'), reports, 'Fall Armyworm', 'Maize', NOW).show).toBe(false)
    expect(earlyWarning(placeById('ilorin-west'), reports, 'Early Blight', 'Tomato', NOW).count).toBe(0)
  })

  it('merges by id, newest first, updating status', () => {
    const fresh: RadarReport = { ...reports[0], id: 'new-1', createdAtMs: NOW + 1000 }
    const merged = mergeReports(reports, [fresh, { ...reports[3], status: 'visited' }])
    expect(merged).toHaveLength(13)
    expect(merged[0].id).toBe('new-1')
    expect(merged.find((r) => r.id === reports[3].id)?.status).toBe('visited')
  })

  it('groups by LGA with severity and open-only filters', () => {
    const all = groupByLga(reports, 'All')
    expect(all.reduce((s, g) => s + g.reports.length, 0)).toBe(12)
    const critical = groupByLga(reports, 'Critical')
    expect(critical.flatMap((g) => g.reports).every((r) => r.severity === 'Critical')).toBe(true)
    expect(critical.map((g) => g.lga).sort()).toEqual(['Ilorin East', 'Ilorin West', 'Pategi'])
    const open = groupByLga(reports, 'All', true)
    expect(open.flatMap((g) => g.reports).some((r) => r.status === 'visited')).toBe(false)
  })

  it('formats time ago', () => {
    expect(timeAgo(NOW - 30_000, NOW)).toBe('just now')
    expect(timeAgo(NOW - 5 * 60_000, NOW)).toBe('5 min ago')
    expect(timeAgo(NOW - 3 * 3_600_000, NOW)).toBe('3 h ago')
    expect(timeAgo(NOW - 2 * 86_400_000, NOW)).toBe('2 d ago')
  })
})
