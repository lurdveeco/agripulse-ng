// COPY of src/lib — edit the original and run `npm run sync:functions`.
/**
 * Validate a diagnosis from Gemini (or anywhere untrusted). Pure, no imports,
 * so the same file can run in the analyze-farm Edge Function (Deno).
 *
 * Rules:
 * - confidence must be a number 0–100, else fallback (it is the trust signal;
 *   if it is broken the rest of the answer is not trusted)
 * - severity must be Low | Moderate | Critical, else fallback
 * - disease must be a non-empty string, else fallback
 * - each treatment needs 3+ non-empty steps (extra steps beyond 6 are dropped), else fallback
 *   (treatments may be omitted only when healthy is true)
 * - other numbers are clamped: leaf_area_pct and yield_loss_pct to 0–100,
 *   prices to ≥ 0 with min ≤ max, box_2d to 0–1000 with min ≤ max
 * - a photo answer never shows more than MAX_PHOTO_CONFIDENCE: in the accuracy check wrong answers came back at 90-95%
 * - alternatives (look-alike diseases) are optional; malformed ones are dropped, at most 2 are kept
 * - missing pcm / yo / ha messages fall back to the English message
 */

export const SEVERITIES = ['Low', 'Moderate', 'Critical'] as const
export type Severity = (typeof SEVERITIES)[number]
export type DiagnosisSource = 'gemini' | 'preset' | 'fallback'

export interface Lesion {
  /** [ymin, xmin, ymax, xmax], normalised 0–1000 */
  box_2d: [number, number, number, number]
  label: string
}

export interface Treatment {
  product: string
  active_ingredient: string
  registration_note: string
  price_min: number
  price_max: number
  unit: string
  dose_per_15l: string
  steps: string[]
}

export interface Messages {
  en: string
  pcm: string
  yo: string
  ha: string
}

/** Another disease the photo could show, and how the farmer can tell them apart. */
export interface Alternative {
  disease: string
  how_to_tell: string
}

export interface Diagnosis {
  healthy: boolean
  disease: string
  pathogen: string
  confidence: number
  severity: Severity
  symptoms: string[]
  leaf_area_pct: number
  lesions: Lesion[]
  yield_loss_pct: number
  organic: Treatment | null
  chemical: Treatment | null
  spray_cost_per_acre_naira: number
  messages: Messages
  /** Set only when look-alikes were given; samples and old answers have none */
  alternatives?: Alternative[]
  source: DiagnosisSource
}

export type ValidationResult =
  | { ok: true; diagnosis: Diagnosis; warnings: string[] }
  | { ok: false; diagnosis: Diagnosis; errors: string[] }

export const MIN_STEPS = 3
export const MAX_STEPS = 6
export const MAX_PHOTO_CONFIDENCE = 90
export const MAX_ALTERNATIVES = 2

const FALLBACK_STEPS = [
  'Take a clearer photo in daylight: one leaf, filling the frame.',
  'Do not spray any chemical until the problem is confirmed.',
  'Send the report to your LGA extension desk for a field visit.',
]

/** Structured fallback: zero confidence so the app takes the low-confidence branch. */
export function fallbackDiagnosis(): Diagnosis {
  const en =
    'We could not diagnose this photo. Take a clearer photo in daylight and send it to your LGA extension desk. Do not spray until confirmed.'
  return {
    healthy: false,
    disease: 'Unable to diagnose',
    pathogen: 'Unknown',
    confidence: 0,
    severity: 'Low',
    symptoms: [],
    leaf_area_pct: 0,
    lesions: [],
    yield_loss_pct: 0,
    organic: null,
    chemical: null,
    spray_cost_per_acre_naira: 0,
    messages: { en, pcm: en, yo: en, ha: en },
    source: 'fallback',
  }
}

export { FALLBACK_STEPS }

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v.trim() : d)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

function clampedNum(v: unknown, lo: number, hi: number, field: string, warnings: string[]): number {
  const n = num(v)
  if (n === null) {
    warnings.push(`${field} missing, set to ${lo}`)
    return lo
  }
  if (n < lo || n > hi) warnings.push(`${field} ${n} clamped`)
  return clamp(n, lo, hi)
}

function validateTreatment(v: unknown, name: string, errors: string[], warnings: string[]): Treatment | null {
  if (!isObj(v)) {
    errors.push(`${name} treatment missing`)
    return null
  }
  const steps = Array.isArray(v.steps) ? v.steps.map((s) => str(s)).filter(Boolean) : []
  if (steps.length < MIN_STEPS) {
    errors.push(`${name} needs at least ${MIN_STEPS} steps, got ${steps.length}`)
    return null
  }
  if (steps.length > MAX_STEPS) warnings.push(`${name} steps trimmed to ${MAX_STEPS}`)
  let lo = Math.max(0, num(v.price_min) ?? 0)
  let hi = Math.max(0, num(v.price_max) ?? 0)
  if (lo > hi) [lo, hi] = [hi, lo]
  return {
    product: str(v.product),
    active_ingredient: str(v.active_ingredient),
    registration_note: str(v.registration_note),
    price_min: Math.round(lo),
    price_max: Math.round(hi),
    unit: str(v.unit),
    dose_per_15l: str(v.dose_per_15l),
    steps: steps.slice(0, MAX_STEPS),
  }
}

function validateLesions(v: unknown, warnings: string[]): Lesion[] {
  if (!Array.isArray(v)) return []
  const out: Lesion[] = []
  for (const l of v) {
    if (!isObj(l) || !Array.isArray(l.box_2d) || l.box_2d.length !== 4) {
      warnings.push('dropped a malformed lesion box')
      continue
    }
    const n = l.box_2d.map((x) => num(x))
    if (n.some((x) => x === null)) {
      warnings.push('dropped a lesion box with non-numbers')
      continue
    }
    const [a, b, c, d] = (n as number[]).map((x) => clamp(x, 0, 1000))
    out.push({
      box_2d: [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)],
      label: str(l.label, 'lesion'),
    })
  }
  return out
}

function validateAlternatives(v: unknown, disease: string, warnings: string[]): Alternative[] {
  if (!Array.isArray(v)) return []
  const seen = new Set([disease.toLowerCase()])
  const out: Alternative[] = []
  for (const a of v) {
    const name = isObj(a) ? str(a.disease).slice(0, 80) : ''
    const how = isObj(a) ? str(a.how_to_tell).slice(0, 200) : ''
    if (!name || !how || seen.has(name.toLowerCase())) {
      warnings.push('dropped an unusable alternative')
      continue
    }
    seen.add(name.toLowerCase())
    out.push({ disease: name, how_to_tell: how })
  }
  return out.slice(0, MAX_ALTERNATIVES)
}

export function validateDiagnosis(raw: unknown, source: DiagnosisSource = 'gemini'): ValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  if (!isObj(raw)) return { ok: false, diagnosis: fallbackDiagnosis(), errors: ['not an object'] }

  const healthy = raw.healthy === true

  const disease = str(raw.disease)
  if (!disease) errors.push('disease missing')

  const confidence = num(raw.confidence)
  if (confidence === null) errors.push('confidence missing')
  else if (confidence < 0 || confidence > 100) errors.push(`confidence ${confidence} out of range 0–100`)

  const severity = SEVERITIES.find((s) => s === raw.severity)
  if (!severity) errors.push(`severity "${String(raw.severity)}" not one of ${SEVERITIES.join(', ')}`)

  let organic: Treatment | null = null
  let chemical: Treatment | null = null
  if (healthy) {
    // A healthy leaf needs no spray: a thin or empty treatment is dropped, not a reason to fail the whole answer.
    const soft: string[] = []
    if (raw.organic !== undefined) organic = validateTreatment(raw.organic, 'organic', soft, warnings)
    if (raw.chemical !== undefined) chemical = validateTreatment(raw.chemical, 'chemical', soft, warnings)
    warnings.push(...soft.map((e) => `${e} (dropped, leaf is healthy)`))
  } else {
    organic = validateTreatment(raw.organic, 'organic', errors, warnings)
    chemical = validateTreatment(raw.chemical, 'chemical', errors, warnings)
  }

  const m = isObj(raw.messages) ? raw.messages : {}
  const en = str(m.en)
  if (!en) errors.push('English message missing')

  if (errors.length) return { ok: false, diagnosis: fallbackDiagnosis(), errors }

  const alternatives = validateAlternatives(raw.alternatives, disease, warnings)
  const rounded = Math.round(confidence as number)
  const diagnosis: Diagnosis = {
    healthy,
    disease,
    pathogen: str(raw.pathogen, 'Unknown'),
    confidence: source === 'gemini' ? Math.min(rounded, MAX_PHOTO_CONFIDENCE) : rounded,
    severity: severity as Severity,
    symptoms: Array.isArray(raw.symptoms) ? raw.symptoms.map((s) => str(s)).filter(Boolean) : [],
    leaf_area_pct: Math.round(clampedNum(raw.leaf_area_pct, 0, 100, 'leaf_area_pct', warnings)),
    lesions: validateLesions(raw.lesions, warnings),
    yield_loss_pct: Math.round(clampedNum(raw.yield_loss_pct, 0, 100, 'yield_loss_pct', warnings)),
    organic,
    chemical,
    spray_cost_per_acre_naira: Math.round(Math.max(0, num(raw.spray_cost_per_acre_naira) ?? 0)),
    messages: {
      en,
      pcm: str(m.pcm) || en,
      yo: str(m.yo) || en,
      ha: str(m.ha) || en,
    },
    ...(alternatives.length ? { alternatives } : {}),
    source,
  }
  return { ok: true, diagnosis, warnings }
}
