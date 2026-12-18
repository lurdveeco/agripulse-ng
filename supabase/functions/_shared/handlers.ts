/**
 * Edge Function logic, kept free of Deno and Supabase imports so Vitest can
 * test it with fake dependencies. Each function's index.ts wires the real ones.
 * Files next to this one marked "COPY of src/lib" are synced by
 * `npm run sync:functions`; do not edit them here.
 */
import { fallbackDiagnosis, validateDiagnosis, type Diagnosis } from './validateDiagnosis.ts'
import { checkLabel, type LabelCheckResult } from './labelCheck.ts'
import {
  buildGeminiRequest,
  DIAGNOSIS_SCHEMA,
  diagnosisPrompt,
  geminiUrl,
  LABEL_PROMPT,
  LABEL_SCHEMA,
  normaliseLabelRead,
  parseDataUrl,
  parseGeminiJson,
  type LabelRead,
} from './gemini.ts'

/**
 * Server-side Gemini budget. A real leaf photo with the full schema (4 languages,
 * lesion boxes) takes 8-15 s, so 7 s always fell back. Kept below the browser's
 * GEMINI_STEP_TIMEOUT_MS (30 s) so a structured fallback still arrives.
 */
export const GEMINI_TIMEOUT_MS = 25_000
export const SAVE_MIN_CONFIDENCE = 40
export const MAX_IMAGE_CHARS = 3_000_000

export interface Reply {
  status: number
  body: Record<string, unknown>
}

export interface GeminiDeps {
  apiKey: string | undefined
  model: string | undefined
  /** POST JSON to Gemini; resolves to the parsed JSON response. */
  post: (url: string, apiKey: string, body: unknown, signal: AbortSignal) => Promise<unknown>
}

export interface ReportRow {
  crop: string
  lga: string
  state: string
  lat: number
  lon: number
  disease: string
  severity: string
  confidence: number
}

export interface ReportPrivate {
  pathogen: string
  leaf_area_pct: number
  source: Diagnosis['source']
  farmer_note: string | null
  diagnosis: Diagnosis
}

export interface AnalyzeDeps extends GeminiDeps {
  insertReport: (row: ReportRow, priv: ReportPrivate) => Promise<{ id: string }>
}

export interface LabelDeps extends GeminiDeps {
  insertLabelCheck: (row: { verdict: string; active_ingredient: string | null; expired: boolean }) => Promise<void>
  now?: () => number
}

export interface VisitDeps {
  markVisited: (id: string) => Promise<boolean>
}

const bad = (message: string): Reply => ({ status: 400, body: { error: message } })

const text = (v: unknown, max: number): string | null => {
  if (typeof v !== 'string') return null
  const t = v.replace(/\s+/g, ' ').trim()
  return t && t.length <= max ? t : null
}

/** Ask Gemini with a timeout. Never throws: returns the JSON or a short failure reason. */
export async function askGemini(
  deps: GeminiDeps,
  prompt: string,
  imageDataUrl: string,
  schema: object,
): Promise<{ ok: true; json: unknown } | { ok: false; reason: string }> {
  if (!deps.apiKey) return { ok: false, reason: 'GEMINI_API_KEY is not set' }
  const image = parseDataUrl(imageDataUrl)
  if (!image) return { ok: false, reason: 'Image must be a JPEG, PNG or WebP data URL' }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS)
  try {
    const res = await deps.post(geminiUrl(deps.model), deps.apiKey, buildGeminiRequest(prompt, image, schema, deps.model), controller.signal)
    return { ok: true, json: parseGeminiJson(res) }
  } catch (err) {
    const msg = controller.signal.aborted ? `Gemini timed out after ${GEMINI_TIMEOUT_MS / 1000} s` : err instanceof Error ? err.message : String(err)
    return { ok: false, reason: msg.slice(0, 200) }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * analyze-farm. Body: { crop, lga, state, lat, lon, note?, image?: dataURL, preset?: diagnosis }.
 * With `preset` (one of the built-in samples) Gemini is skipped and source=preset.
 * Saves a report when not healthy and confidence ≥ 40. Always replies with a usable diagnosis.
 */
export async function handleAnalyze(body: unknown, deps: AnalyzeDeps): Promise<Reply> {
  const b = (body ?? {}) as Record<string, unknown>
  const crop = text(b.crop, 40)
  const lga = text(b.lga, 40)
  const state = text(b.state, 40)
  const lat = Number(b.lat)
  const lon = Number(b.lon)
  if (!crop || !lga || !state) return bad('crop, lga and state are required')
  if (!(lat >= 4 && lat <= 14 && lon >= 2.5 && lon <= 15)) return bad('lat/lon must be inside Nigeria')
  const note = typeof b.note === 'string' ? b.note.slice(0, 500) : ''

  let diagnosis: Diagnosis
  let fallbackReason: string | undefined
  if (b.preset !== undefined) {
    const v = validateDiagnosis(b.preset, 'preset')
    diagnosis = v.diagnosis
    if (!v.ok) fallbackReason = `Invalid preset: ${v.errors[0]}`
  } else {
    if (typeof b.image !== 'string' || b.image.length > MAX_IMAGE_CHARS) return bad('image (data URL, max ~2 MB) is required')
    const out = await askGemini(deps, diagnosisPrompt({ crop, lga, state, note }), b.image, DIAGNOSIS_SCHEMA)
    if (out.ok) {
      const v = validateDiagnosis(out.json, 'gemini')
      diagnosis = v.diagnosis
      if (!v.ok) fallbackReason = `Invalid answer: ${v.errors[0]}`
    } else {
      diagnosis = fallbackDiagnosis()
      fallbackReason = out.reason
    }
  }

  let report: { id: string } | null = null
  let saveError: string | undefined
  const shouldSave = !diagnosis.healthy && diagnosis.source !== 'fallback' && diagnosis.confidence >= SAVE_MIN_CONFIDENCE
  if (shouldSave) {
    try {
      report = await deps.insertReport(
        { crop, lga, state, lat, lon, disease: diagnosis.disease.slice(0, 80), severity: diagnosis.severity, confidence: Math.round(diagnosis.confidence) },
        { pathogen: diagnosis.pathogen.slice(0, 120), leaf_area_pct: Math.round(diagnosis.leaf_area_pct), source: diagnosis.source, farmer_note: note || null, diagnosis },
      )
    } catch (err) {
      saveError = (err instanceof Error ? err.message : String(err)).slice(0, 200)
    }
  }
  return { status: 200, body: { diagnosis, fallbackReason, report, saved: report !== null, saveError } }
}

/** Today's date in Africa/Lagos (UTC+1, no daylight saving), "YYYY-MM-DD". */
export function lagosToday(nowMs: number): string {
  return new Date(nowMs + 3_600_000).toISOString().slice(0, 10)
}

/** check-label. Body: { image: dataURL, recommended: string[] }. */
export async function handleCheckLabel(body: unknown, deps: LabelDeps): Promise<Reply> {
  const b = (body ?? {}) as Record<string, unknown>
  if (typeof b.image !== 'string' || b.image.length > MAX_IMAGE_CHARS) return bad('image (data URL, max ~2 MB) is required')
  const recommended = Array.isArray(b.recommended)
    ? b.recommended.map((x) => text(x, 120)).filter((x): x is string => x !== null).slice(0, 4)
    : []
  const today = lagosToday((deps.now ?? Date.now)())
  const out = await askGemini(deps, LABEL_PROMPT, b.image, LABEL_SCHEMA)
  const fields: LabelRead | null = out.ok ? normaliseLabelRead(out.json) : null
  const result: LabelCheckResult = checkLabel(fields, recommended, today)
  try {
    await deps.insertLabelCheck({ verdict: result.verdict, active_ingredient: fields?.activeIngredient ?? null, expired: result.expired })
  } catch {
    /* logging is best-effort; the farmer still gets the verdict */
  }
  return { status: 200, body: { fields, result, today, fallbackReason: out.ok ? undefined : out.reason } }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** mark-visited (demo only, no auth in this prototype). Body: { id }. */
export async function handleMarkVisited(body: unknown, deps: VisitDeps): Promise<Reply> {
  const id = (body as Record<string, unknown> | null)?.id
  if (typeof id !== 'string' || !UUID.test(id)) return bad('id must be a report UUID')
  const found = await deps.markVisited(id)
  return found ? { status: 200, body: { id, status: 'visited' } } : { status: 404, body: { error: 'report not found' } }
}
