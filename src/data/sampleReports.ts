/**
 * 12 SAMPLE outbreak reports across Kwara LGAs, used offline (and later seeded
 * into Supabase). Ages are relative to "now" so the 7-day window always works.
 * No names or phone numbers.
 */
import type { Severity } from '../lib/validateDiagnosis'
import { placeById } from './places'

export interface OutbreakReport {
  id: string
  createdAtMs: number
  crop: string
  lga: string
  state: string
  lat: number
  lon: number
  disease: string
  severity: Severity
  confidence: number
  status: 'received' | 'visited'
  /** true for seeded demo data */
  sample: boolean
}

const SEED: [string, string, string, Severity, number, number][] = [
  // placeId, crop, disease, severity, confidence, days ago
  ['ilorin-west', 'Maize', 'Fall Armyworm', 'Critical', 89, 1],
  ['ilorin-south', 'Maize', 'Fall Armyworm', 'Moderate', 82, 2],
  ['asa', 'Maize', 'Fall Armyworm', 'Moderate', 77, 3],
  ['ilorin-east', 'Maize', 'Fall Armyworm', 'Critical', 91, 5],
  ['oyun', 'Maize', 'Fall Armyworm', 'Moderate', 80, 4],
  ['offa', 'Cassava', 'Cassava Mosaic Disease', 'Moderate', 85, 2],
  ['irepodun', 'Cassava', 'Cassava Mosaic Disease', 'Low', 72, 6],
  ['ifelodun', 'Tomato', 'Early Blight', 'Moderate', 84, 3],
  ['moro', 'Maize', 'Fall Armyworm', 'Low', 70, 9],
  ['edu', 'Rice', 'Rice Blast', 'Moderate', 76, 5],
  ['kaiama', 'Sorghum', 'Fall Armyworm', 'Low', 68, 12],
  ['pategi', 'Cassava', 'Cassava Mosaic Disease', 'Critical', 88, 1],
]

export function sampleReports(nowMs: number): OutbreakReport[] {
  return SEED.map(([placeId, crop, disease, severity, confidence, daysAgo], i) => {
    const p = placeById(placeId)
    return {
      id: `sample-${String(i + 1).padStart(2, '0')}`,
      createdAtMs: nowMs - daysAgo * 86_400_000 - i * 3_600_000,
      crop,
      lga: p.name,
      state: p.state,
      lat: p.lat,
      lon: p.lon,
      disease,
      severity,
      confidence,
      status: daysAgo > 7 ? 'visited' : 'received',
      sample: true,
    }
  })
}
