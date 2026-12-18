/**
 * External services. Every call here is wrapped in withTimeout by the runner.
 * Gemini runs only server-side (Supabase Edge Function, Phase 4); until those
 * are deployed these calls fail fast and the runner uses its labelled fallback.
 */
import { openMeteoUrl, parseOpenMeteo, type Forecast } from '../lib/openMeteo'
import type { Diagnosis } from '../lib/validateDiagnosis'
import type { LabelFields } from '../lib/labelCheck'
import type { OutbreakReport } from '../data/sampleReports'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)

export async function fetchForecast(lat: number, lon: number, signal: AbortSignal): Promise<Forecast> {
  const res = await fetch(openMeteoUrl(lat, lon), { signal })
  if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`)
  return parseOpenMeteo(await res.json())
}

export async function analyzeLeafRemote(
  _args: { imageDataUrl: string; crop: string; lga: string; note: string },
  _signal: AbortSignal,
): Promise<unknown> {
  if (!supabaseConfigured) throw new Error('Gemini not connected yet (Demo mode)')
  // Phase 4: POST to the analyze-farm Edge Function.
  throw new Error('analyze-farm Edge Function not deployed yet')
}

export async function saveReportRemote(
  _report: Omit<OutbreakReport, 'id' | 'createdAtMs' | 'sample'> & { diagnosis: Diagnosis },
  _signal: AbortSignal,
): Promise<{ id: string }> {
  if (!supabaseConfigured) throw new Error('Supabase not connected yet (Demo mode)')
  // Phase 4: POST to the analyze-farm Edge Function (service role inserts).
  throw new Error('Supabase report insert not deployed yet')
}

/** Label fields read by Gemini Vision (check-label Edge Function, Phase 4). */
export async function readLabelRemote(_imageDataUrl: string, _signal: AbortSignal): Promise<LabelFields> {
  if (!supabaseConfigured) throw new Error('Gemini not connected yet (Demo mode)')
  throw new Error('check-label Edge Function not deployed yet')
}

/* ---------- Local, device-only storage (no names or phone numbers) ---------- */

const LOCAL_REPORTS = 'agripulse.localReports'
const FOLLOWUPS = 'agripulse.followups'

function readJson<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key)
    return v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage full or blocked: ignore, the run continues */
  }
}

export function localReports(): OutbreakReport[] {
  return readJson<OutbreakReport[]>(LOCAL_REPORTS, [])
}

export function saveLocalReport(r: OutbreakReport) {
  writeJson(LOCAL_REPORTS, [r, ...localReports()].slice(0, 50))
}

export function saveFollowup(f: { dueLocal: string; lga: string; disease: string }) {
  writeJson(FOLLOWUPS, [f, ...readJson<unknown[]>(FOLLOWUPS, [])].slice(0, 20))
}
