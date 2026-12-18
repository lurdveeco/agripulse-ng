/**
 * External services. Every call here is wrapped in withTimeout by its caller
 * (8 s, labelled fallback). Gemini runs only server-side in Supabase Edge
 * Functions; the browser never sees GEMINI_API_KEY. With no Supabase settings
 * these calls fail fast and the app stays in Demo mode.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { openMeteoUrl, parseOpenMeteo, type Forecast } from '../lib/openMeteo'
import type { LabelFields } from '../lib/labelCheck'
import type { OutbreakReport } from '../data/sampleReports'
import { pickSupabaseConfig } from '../lib/publicConfig'

// Public by design; env values override only with a browser-safe key (see publicConfig.ts).
const { url: SUPABASE_URL, key: SUPABASE_ANON_KEY } = pickSupabaseConfig(
  import.meta.env.VITE_SUPABASE_URL as string | undefined,
  import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined,
)

export const supabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)

let client: SupabaseClient | null = null
export function supabase(): SupabaseClient | null {
  if (!supabaseConfigured) return null
  client ??= createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, { auth: { persistSession: false } })
  return client
}

export async function fetchForecast(lat: number, lon: number, signal: AbortSignal): Promise<Forecast> {
  const res = await fetch(openMeteoUrl(lat, lon), { signal })
  if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`)
  return parseOpenMeteo(await res.json())
}

/** POST to a Supabase Edge Function. Throws on network or HTTP errors. */
async function callFunction<T>(name: string, body: unknown, signal: AbortSignal): Promise<T> {
  if (!supabaseConfigured) throw new Error('Supabase not connected (Demo mode)')
  const res = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY!, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
    body: JSON.stringify(body),
    signal,
  })
  const json = (await res.json().catch(() => ({}))) as T & { error?: string }
  if (!res.ok) throw new Error(json.error ?? `${name} HTTP ${res.status}`)
  return json
}

export interface PlaceArgs {
  crop: string
  lga: string
  state: string
  lat: number
  lon: number
  note: string
}

export interface AnalyzeReply {
  /** Untrusted until validated again in the browser */
  diagnosis: unknown
  /** Set when the server used its structured fallback (no key, timeout, bad answer) */
  fallbackReason?: string
  report: { id: string } | null
  saveError?: string
}

/** analyze-farm with a photo: Gemini diagnosis; the server saves the report if it qualifies. */
export function analyzeLeafRemote(args: PlaceArgs & { imageDataUrl: string }, signal: AbortSignal): Promise<AnalyzeReply> {
  const { imageDataUrl, ...place } = args
  return callFunction<AnalyzeReply>('analyze-farm', { ...place, image: imageDataUrl }, signal)
}

/** analyze-farm with a built-in sample: skips Gemini, saves with source=preset. */
export async function saveReportRemote(args: PlaceArgs & { preset: unknown }, signal: AbortSignal): Promise<{ id: string }> {
  const r = await callFunction<AnalyzeReply>('analyze-farm', args, signal)
  if (!r.report) throw new Error(r.saveError ? `Save failed: ${r.saveError}` : 'Report not saved')
  return r.report
}

/** check-label: Gemini Vision reads the label. Null fields = not readable. */
export async function readLabelRemote(imageDataUrl: string, recommended: string[], signal: AbortSignal): Promise<LabelFields | null> {
  const r = await callFunction<{ fields: LabelFields | null; fallbackReason?: string }>('check-label', { image: imageDataUrl, recommended }, signal)
  if (r.fallbackReason) throw new Error(r.fallbackReason)
  return r.fields
}

/** mark-visited (demo only, no auth). */
export async function markVisitedRemote(id: string, signal: AbortSignal): Promise<void> {
  await callFunction('mark-visited', { id }, signal)
}

const PUBLIC_COLUMNS = 'id, created_at, crop, lga, state, lat, lon, disease, severity, confidence, status, sample'

interface ReportRow {
  id: string
  created_at: string
  crop: string
  lga: string
  state: string
  lat: number
  lon: number
  disease: string
  severity: OutbreakReport['severity']
  confidence: number
  status: OutbreakReport['status']
  sample: boolean
}

export function rowToReport(r: ReportRow): OutbreakReport {
  return {
    id: r.id,
    createdAtMs: Date.parse(r.created_at),
    crop: r.crop,
    lga: r.lga,
    state: r.state,
    lat: r.lat,
    lon: r.lon,
    disease: r.disease,
    severity: r.severity,
    confidence: r.confidence,
    status: r.status,
    sample: r.sample,
  }
}

/** Public report columns from the last `days` days (anon can read only these). */
export async function fetchReportsRemote(days: number, signal: AbortSignal): Promise<OutbreakReport[]> {
  const db = supabase()
  if (!db) throw new Error('Supabase not connected (Demo mode)')
  const since = new Date(Date.now() - days * 86_400_000).toISOString()
  const { data, error } = await db
    .from('farm_reports')
    .select(PUBLIC_COLUMNS)
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(500)
    .abortSignal(signal)
  if (error) throw new Error(error.message)
  return (data as ReportRow[]).map(rowToReport)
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
