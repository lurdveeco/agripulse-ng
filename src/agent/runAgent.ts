/**
 * The AgriPulse agent: runs the 8 tools in order, emitting a Thought, a tool
 * call with real arguments, an Observation with real values, the status, the
 * real start time and the real duration for each step (F1).
 *
 * Branches visible in the trace:
 *  - confidence < 60%  → "Low confidence — asking for a clearer photo and
 *    pointing to the LGA extension officer", chemical advice skipped
 *  - rain ≥ 40% within 3 h → "Rain risk — re-planning" + a second
 *    find_spray_window call that returns the next safe 2-hour window
 *
 * Every external call goes through withTimeout (8 s, 30 s for Gemini photos, labelled fallback, F3).
 */
import { CROP_ECONOMICS, DEFAULT_BAGS_TO_SELL, HUB_PRICE_FACTOR, LABOUR_PER_KNAPSACK, transportPerBag, type Crop } from '../data/crops'
import { HUBS, SELLING_HUB_IDS, placeById, type HubPlace, type Place } from '../data/places'
import { sampleById, svgToDataUrl, type Sample, type SampleId } from '../data/samples'
import { sampleReports, type OutbreakReport } from '../data/sampleReports'
import { formatFarm, parseQuantity, planDose, toAcres, type DosePlan, type FarmUnit } from '../lib/dose'
import { formatNaira } from '../lib/format'
import { countNearbyRecent, distanceKm, nearest } from '../lib/geo'
import { bestMarket, type BestMarket, type Hub } from '../lib/market'
import { forceRain, seasonalForecast, type Forecast } from '../lib/openMeteo'
import { costOfInaction, cropValue, labourCost, returnOnSpend, timingSaving, type ReturnOnSpend } from '../lib/savings'
import { addHoursLocal, findSprayWindow, formatWindowLabel, maxRainAhead, planSpray, type SprayPlan, type SprayWindow } from '../lib/sprayWindow'
import { fallbackDiagnosis, validateDiagnosis, type Diagnosis, type Treatment } from '../lib/validateDiagnosis'
import { GEMINI_STEP_TIMEOUT_MS, withTimeout } from '../lib/withTimeout'
import { analyzeLeafRemote, fetchForecast, fetchReportsRemote, saveFollowup, saveLocalReport, saveReportRemote, supabaseConfigured } from './services'
import { formatDay, lagosNowLocal, prefersReducedMotion } from './time'

export type ToolName =
  | 'analyze_leaf'
  | 'get_forecast'
  | 'find_spray_window'
  | 'price_cure'
  | 'find_dealer_and_market'
  | 'route_to_extension_desk'
  | 'teach_farmer'
  | 'schedule_followup'

export type StepStatus = 'pending' | 'running' | 'completed' | 'fallback'

export interface AgentStep {
  key: string
  tool: ToolName
  thought: string
  call: string
  observation?: string
  status: StepStatus
  startedAt?: number
  durationMs?: number
  fallbackReason?: string
  branch?: 'rain' | 'low-confidence'
}

export interface RunInput {
  sampleId: SampleId | null
  photoDataUrl: string | null
  photoSize?: { w: number; h: number }
  crop: Crop
  farmSize: number
  unit: FarmUnit
  placeId: string
  note: string
  /** Demo: inject rain in the next hours */
  forceRain: boolean
  /** F3 Offline demo switch: force every fallback */
  offline: boolean
  lang: 'en' | 'pcm' | 'yo' | 'ha' | 'ig'
}

export interface CureCalc {
  treatment: Treatment
  dose: DosePlan
  doseLabel: string
}

export interface RunResult {
  input: RunInput
  sample?: Sample
  imageUrl: string | null
  diagnosis: Diagnosis
  lowConfidence: boolean
  /** Confidently healthy: no cures, no spray plan, no costs */
  healthy: boolean
  place: Place
  forecast: Forecast
  plan: SprayPlan
  window: SprayWindow | null
  windowLabel: string | null
  replanned: boolean
  cures: { organic: CureCalc | null; chemical: CureCalc | null; isVirus: boolean }
  money: {
    labour: number
    productCost: number
    timingSaved: number
    delayRecommended: boolean
    cropValue: number
    protect: number
    roi: ReturnOnSpend
    market: BestMarket
    bags: number
    inputHub: HubPlace
  }
  /** "Received" only when Supabase saved the report, so the officer view can show it */
  report: { id: string; desk: string; status: 'Received' | 'Not sent'; savedTo: 'supabase' | 'device' | 'not saved'; nearbyCount: number }
  lessonTitle: string
  followupLocal: string
}

/** Selling hubs for a crop, priced per 100 kg bag, with transport from this place. */
export function sellingHubs(place: Place, crop: Crop): Hub[] {
  const econ = CROP_ECONOMICS[crop]
  return SELLING_HUB_IDS.map((id) => {
    const h = HUBS.find((x) => x.id === id)!
    return {
      id,
      name: `${h.name.replace(' Agro-Input Zone', '')}, ${h.city}`,
      pricePerBag: Math.round((econ.farmgatePerBag * HUB_PRICE_FACTOR[id]) / 100) * 100,
      transportPerBag: transportPerBag(distanceKm(place, h)),
    }
  })
}

export const LOW_CONFIDENCE = 60
export const SAVE_MIN_CONFIDENCE = 40
export const LOW_CONF_THOUGHT = 'Low confidence — asking for a clearer photo and pointing to the LGA extension officer'
export const RAIN_THOUGHT = 'Rain risk — re-planning'

export const TOOL_ORDER: ToolName[] = [
  'analyze_leaf',
  'get_forecast',
  'find_spray_window',
  'price_cure',
  'find_dealer_and_market',
  'route_to_extension_desk',
  'teach_farmer',
  'schedule_followup',
]

const PLANNED_THOUGHTS: Record<ToolName, string> = {
  analyze_leaf: 'Look at the leaf for disease or pest damage.',
  get_forecast: 'Get the 48-hour weather for this farm.',
  find_spray_window: 'Find a safe 2-hour spray window.',
  price_cure: 'Price organic and chemical cures for this farm size.',
  find_dealer_and_market: 'Find the agro-dealer and the best market to sell.',
  route_to_extension_desk: 'Route the report to the LGA extension desk.',
  teach_farmer: 'Prepare a short lesson.',
  schedule_followup: 'Schedule a re-check in 5 days.',
}

export function initialSteps(): AgentStep[] {
  return TOOL_ORDER.map((tool) => ({ key: tool, tool, thought: PLANNED_THOUGHTS[tool], call: `${tool}()`, status: 'pending' }))
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const q = (s: string) => `"${s}"`
const num1 = (n: number) => Math.round(n * 10) / 10

function cureCalc(t: Treatment | null, input: RunInput): CureCalc | null {
  if (!t) return null
  const dose = parseQuantity(t.dose_per_15l)
  const pack = parseQuantity(t.unit)
  const plan = planDose({
    farmSize: input.farmSize,
    unit: input.unit,
    dosePer15L: dose?.amount ?? 0,
    packSize: pack && dose && pack.base === dose.base ? pack.amount : 0,
    priceMinPerPack: t.price_min,
    priceMaxPerPack: t.price_max,
  })
  return { treatment: t, dose: plan, doseLabel: t.dose_per_15l }
}

export interface RunHandle {
  cancelled: boolean
}

/**
 * Run the agent. `onSteps` receives the full step list after every change.
 * Never throws: every failure becomes a labelled fallback.
 */
export async function runAgent(
  input: RunInput,
  onSteps: (steps: AgentStep[]) => void,
  handle: RunHandle = { cancelled: false },
): Promise<RunResult | null> {
  const steps = initialSteps()
  const emit = () => !handle.cancelled && onSteps(steps.map((s) => ({ ...s })))
  const reduced = prefersReducedMotion()
  const gap = reduced ? 60 : 260
  const minVisible = reduced ? 80 : 420
  emit()

  /** Run one step: Running → work (timed) → Completed / Fallback used. */
  async function step<T>(
    index: number,
    plan: { thought: string; call: string; branch?: AgentStep['branch'] },
    work: () => Promise<{ value: T; observation: string; fallbackReason?: string }>,
  ): Promise<T> {
    const s = steps[index]
    Object.assign(s, plan, { status: 'running', startedAt: Date.now() })
    emit()
    const t0 = performance.now()
    const out = await work()
    const durationMs = performance.now() - t0
    // Keep "Running…" visible briefly; the shown duration is the real work time only.
    const shown = performance.now() - t0
    if (shown < minVisible) await sleep(minVisible - shown)
    Object.assign(s, {
      observation: out.observation,
      status: out.fallbackReason ? 'fallback' : 'completed',
      fallbackReason: out.fallbackReason,
      durationMs,
    })
    emit()
    await sleep(gap)
    return out.value
  }

  const sample = sampleById(input.sampleId)
  const place = placeById(input.placeId)
  const crop: Crop = sample?.crop ?? input.crop
  const nowLocal = lagosNowLocal()
  const imageUrl = sample ? svgToDataUrl(sample.svg) : input.photoDataUrl

  const placeArgs = { crop, lga: place.name, state: place.state, lat: place.lat, lon: place.lon, note: input.note }
  /** What analyze-farm did with an uploaded photo (it saves qualifying reports itself). */
  const remote: { value: { report: { id: string } | null; saveError?: string } | null } = { value: null }

  /* 1. analyze_leaf ------------------------------------------------- */
  const imageArg = sample
    ? `sample:${sample.id}`
    : input.photoDataUrl
      ? `upload.jpg${input.photoSize ? ` (${input.photoSize.w}×${input.photoSize.h})` : ''}`
      : 'none'
  const diagnosis = await step(
    0,
    {
      thought: sample
        ? `Reading the ${crop.toLowerCase()} leaf: looking for holes, spots, mottling and insects.`
        : input.photoDataUrl
          ? `Sending the ${crop.toLowerCase()} photo to Gemini Vision for a diagnosis.`
          : 'No photo yet: I cannot diagnose without a leaf photo.',
      call: `analyze_leaf(image=${q(imageArg)}, crop=${q(crop)}, lga=${q(place.name)}${input.note ? `, note=${q(input.note.slice(0, 40))}` : ''})`,
    },
    async () => {
      if (sample) {
        const v = validateDiagnosis(sample.preset, 'preset')
        return { value: v.diagnosis, observation: '' }
      }
      if (!input.photoDataUrl) {
        return { value: fallbackDiagnosis(), observation: '', fallbackReason: 'No photo provided' }
      }
      const out = await withTimeout(
        (signal) => analyzeLeafRemote({ imageDataUrl: input.photoDataUrl!, ...placeArgs }, signal),
        () => null,
        { forceFallback: input.offline, timeoutMs: GEMINI_STEP_TIMEOUT_MS },
      )
      if (out.status === 'fallback' || out.value === null) {
        return { value: fallbackDiagnosis(), observation: '', fallbackReason: out.fallbackReason }
      }
      if (out.value.fallbackReason) {
        // The server answered but used its structured fallback (no key, timeout, bad answer).
        return { value: fallbackDiagnosis(), observation: '', fallbackReason: `Server fallback: ${out.value.fallbackReason}` }
      }
      remote.value = { report: out.value.report, saveError: out.value.saveError }
      const v = validateDiagnosis(out.value.diagnosis, 'gemini')
      return v.ok
        ? { value: v.diagnosis, observation: '' }
        : { value: v.diagnosis, observation: '', fallbackReason: `Invalid answer: ${v.errors[0]}` }
    },
  )
  if (handle.cancelled) return null
  const lowConfidence = diagnosis.confidence < LOW_CONFIDENCE
  const healthy = diagnosis.healthy && !lowConfidence
  steps[0].observation = diagnosis.source === 'fallback'
    ? `No reliable diagnosis · confidence 0% · ${steps[0].fallbackReason ?? 'fallback'}`
    : `${diagnosis.disease} (${diagnosis.pathogen}) · ${diagnosis.confidence}% confidence · ${diagnosis.severity} · ${diagnosis.leaf_area_pct}% of leaf affected · ${diagnosis.lesions.length} lesion boxes${diagnosis.alternatives ? ` · could also be ${diagnosis.alternatives.map((a) => a.disease).join(' or ')}` : ''}`
  emit()

  /* 2. get_forecast ------------------------------------------------- */
  const forecast = await step(
    1,
    {
      thought: `Checking live weather at ${place.name} for the next 48 hours.`,
      call: `get_forecast(lat=${place.lat.toFixed(2)}, lon=${place.lon.toFixed(2)}, hours=48, tz="Africa/Lagos")`,
    },
    async () => {
      const out = await withTimeout((signal) => fetchForecast(place.lat, place.lon, signal), () => seasonalForecast(nowLocal), {
        forceFallback: input.offline,
      })
      let f = out.value
      if (input.forceRain) f = forceRain(f)
      const c = f.current
      const rain3 = maxRainAhead(f.hours, f.nowIndex)
      return {
        value: f,
        observation:
          `${f.source === 'open-meteo' ? 'Open-Meteo' : 'Seasonal estimate'} · now ${num1(c.tempC)}°C, humidity ${Math.round(c.humidityPct)}%, wind ${num1(c.windKmh)} km/h · ` +
          `max rain next 3 h ${rain3 === null ? 'unknown' : `${rain3}%`}${f.rainForced ? ' (demo: rain forced)' : ''} · ${f.hours.length} hourly points`,
        fallbackReason: out.status === 'fallback' ? out.fallbackReason : undefined,
      }
    },
  )
  if (handle.cancelled) return null

  /* 3. find_spray_window (+ rain re-plan branch) --------------------- */
  const nowSlot = forecast.hours[forecast.nowIndex]?.time ?? nowLocal
  const plan = planSpray(forecast.hours, forecast.nowIndex)
  let window: SprayWindow | null = plan.window
  await step(
    2,
    {
      thought: 'Rating each hour: rain within 3 h, wind, heat and darkness, then looking for 2 safe hours in a row.',
      call: `find_spray_window(from=${q(nowSlot)}, hours=2, rain_max=40, wind_max=20, temp_max=34)`,
    },
    async () => {
      const now = plan.rated[forecast.nowIndex]
      let observation: string
      if (plan.safeNow && window) observation = `Safe now: ${formatWindowLabel(window, nowLocal)} (rain ${now.precipProb}%, wind ${num1(now.windKmh)} km/h, ${num1(now.tempC)}°C)`
      else if (plan.rainRisk) observation = `Unsafe now: rain ${maxRainAhead(forecast.hours, forecast.nowIndex)}% within 3 h`
      else if (window) observation = `Not safe now (${now?.reasons.join(', ') || 'marginal'}). Best window: ${formatWindowLabel(window, nowLocal)}`
      else observation = 'No safe 2-hour window in the next 48 hours'
      return { value: null, observation }
    },
  )
  let replanned = false
  if (plan.rainRisk) {
    // Insert the visible re-plan step right after find_spray_window
    steps.splice(3, 0, {
      key: 'find_spray_window_replan',
      tool: 'find_spray_window',
      thought: RAIN_THOUGHT,
      call: '',
      status: 'pending',
      branch: 'rain',
    })
    const from = addHoursLocal(nowSlot, 1)
    window = await step(
      3,
      { thought: RAIN_THOUGHT, call: `find_spray_window(from=${q(from)}, hours=2, avoid_rain=true)`, branch: 'rain' },
      async () => {
        const w = findSprayWindow(forecast.hours, forecast.nowIndex + 1)
        if (!w) return { value: null, observation: 'No safe 2-hour window in the forecast: wait and re-check tomorrow' }
        const h = forecast.hours[w.startIndex]
        return {
          value: w,
          observation: `Next safe window: ${formatWindowLabel(w, nowLocal)} (rain ${h.precipProb}%, wind ${num1(h.windKmh)} km/h, ${num1(h.tempC)}°C)`,
        }
      },
    )
    replanned = true
  }
  if (handle.cancelled) return null
  const at = (tool: ToolName) => steps.findIndex((s) => s.key === tool)
  const windowLabel = window ? formatWindowLabel(window, nowLocal) : null

  /* 4. price_cure ---------------------------------------------------- */
  const isVirus = sample?.isVirus ?? /virus|mosaic/i.test(diagnosis.pathogen + diagnosis.disease)
  const cures = await step(
    at('price_cure'),
    lowConfidence
      ? { thought: LOW_CONF_THOUGHT, call: `price_cure(skip_chemical=true, reason="confidence ${diagnosis.confidence}%")`, branch: 'low-confidence' }
      : healthy
      ? { thought: 'The leaf looks healthy: no spray needed, so there is nothing to price.', call: 'price_cure(skip=true, reason="healthy leaf")' }
      : {
          thought: isVirus
            ? 'This is a virus: no spray cures it. Pricing whitefly control and clean planting material instead.'
            : `Scaling the dose to ${formatFarm(input.farmSize, input.unit)} and pricing both cures in Naira.`,
          call: `price_cure(active=${q(diagnosis.chemical?.active_ingredient ?? 'none')}, farm=${q(formatFarm(input.farmSize, input.unit))}, knapsack="15L")`,
        },
    async () => {
      if (lowConfidence) {
        return {
          value: { organic: null, chemical: null, isVirus },
          observation: 'Chemical advice skipped. Retake tips shown: daylight, one leaf, fill the frame.',
        }
      }
      if (healthy) return { value: { organic: null, chemical: null, isVirus: false }, observation: 'No spray needed: nothing to buy.' }
      const organic = cureCalc(diagnosis.organic, input)
      const chemical = cureCalc(diagnosis.chemical, input)
      const part = (label: string, c: CureCalc | null) =>
        c ? `${label}: ${c.dose.packs} × ${c.treatment.unit} = ${formatNaira(c.dose.costMin)}–${formatNaira(c.dose.costMax)}` : `${label}: none`
      return {
        value: { organic, chemical, isVirus },
        observation: `${chemical?.dose.knapsacks ?? organic?.dose.knapsacks ?? 0} knapsacks · ${part('Chemical', chemical)} · ${part('Organic', organic)}`,
      }
    },
  )
  if (handle.cancelled) return null

  /* 5. find_dealer_and_market ---------------------------------------- */
  const bags = DEFAULT_BAGS_TO_SELL
  const econ = CROP_ECONOMICS[crop]
  const marketOut = await step(
    at('find_dealer_and_market'),
    {
      thought: 'Finding the nearest agro-input hub and comparing hub prices after transport.',
      call: `find_dealer_and_market(place=${q(place.name)}, crop=${q(crop)}, bags=${bags})`,
    },
    async () => {
      const inputHub =
        HUBS.find((h) => h.id === place.hubId) ?? nearest(place, HUBS) ?? HUBS[0]
      const market = bestMarket(econ.farmgatePerBag, sellingHubs(place, crop), bags)
      const best = market.hub
        ? `Best market: ${market.hub.name} → +${formatNaira(market.extraProfit)} for ${bags} bags`
        : 'Best market: sell at the farmgate (no hub pays more after transport)'
      return { value: { inputHub, market }, observation: `Agro-input: ${inputHub.name} (${inputHub.city}) · ${best}` }
    },
  )
  if (handle.cancelled) return null

  /* 6. route_to_extension_desk ---------------------------------------- */
  const desk = `${place.name} Extension Desk (sample)`
  const report = await step<RunResult['report']>(
    at('route_to_extension_desk'),
    {
      thought: healthy ? 'Healthy leaf: checking whether there is anything to report.' : lowConfidence ? 'The diagnosis is uncertain: saving it for the extension desk only if it is clear enough.' : 'Logging the outbreak and routing it to the LGA extension desk.',
      call: `route_to_extension_desk(lga=${q(place.name)}, disease=${q(diagnosis.disease)}, severity=${q(diagnosis.severity)}, confidence=${diagnosis.confidence})`,
    },
    async () => {
      const nowMs = Date.now()
      // Other farms' reports in the last 7 days: Supabase when live, else the 12 samples.
      // This device's own repeat runs are not counted.
      const listed = supabaseConfigured
        ? await withTimeout((signal) => fetchReportsRemote(7, signal), () => sampleReports(nowMs), { forceFallback: input.offline })
        : null
      const all: OutbreakReport[] = listed?.value ?? sampleReports(nowMs)
      const countNearby = (excludeId?: string) =>
        countNearbyRecent(
          place,
          all.filter((r) => r.disease === diagnosis.disease && r.id !== excludeId),
          30,
          nowMs - 7 * 86_400_000,
        )
      const id = `AP-${nowMs.toString(36).toUpperCase().slice(-6)}`
      const shouldSave = !diagnosis.healthy && diagnosis.confidence >= SAVE_MIN_CONFIDENCE
      if (!shouldSave) {
        return {
          value: { id, desk, status: 'Not sent' as const, savedTo: 'not saved' as const, nearbyCount: countNearby() },
          observation: diagnosis.healthy
            ? 'No report sent: no disease or pest found'
            : `Not sent: confidence is below ${SAVE_MIN_CONFIDENCE}%. Retake the photo or show the leaf to your LGA extension officer`,
          fallbackReason: listed?.status === 'fallback' ? listed.fallbackReason : undefined,
        }
      }
      const base = {
        crop,
        lga: place.name,
        state: place.state,
        lat: place.lat,
        lon: place.lon,
        disease: diagnosis.disease,
        severity: diagnosis.severity,
        confidence: diagnosis.confidence,
        status: 'received' as const,
      }
      // Uploaded photos were already saved by analyze-farm; samples are saved now with source=preset.
      const out: { value: { id: string } | null; status: 'completed' | 'fallback'; fallbackReason?: string } = remote.value
        ? remote.value.report
          ? { value: remote.value.report, status: 'completed' }
          : { value: null, status: 'fallback', fallbackReason: remote.value.saveError ? `Save failed: ${remote.value.saveError}` : 'Report not saved' }
        : sample
          ? await withTimeout((signal) => saveReportRemote({ ...placeArgs, preset: sample.preset }, signal), () => null, { forceFallback: input.offline })
          : { value: null, status: 'fallback', fallbackReason: 'Supabase not connected (Demo mode)' }
      const savedTo = out.status === 'completed' && out.value ? ('supabase' as const) : ('device' as const)
      const finalId = out.value?.id ?? id
      if (savedTo === 'device') saveLocalReport({ ...base, id: finalId, createdAtMs: nowMs, sample: true })
      const count = countNearby(finalId) + 1
      return {
        value: { id: finalId, desk, status: savedTo === 'supabase' ? ('Received' as const) : ('Not sent' as const), savedTo, nearbyCount: count },
        observation: `${finalId.length > 12 ? finalId.slice(0, 8) : finalId} → ${desk} · ${savedTo === 'supabase' ? 'Received · saved to Supabase' : 'Not sent · saved on this device only'} · ${count} ${diagnosis.disease} report${count === 1 ? '' : 's'} within 30 km in 7 days`,
        fallbackReason: out.status === 'fallback' ? out.fallbackReason : listed?.status === 'fallback' ? listed.fallbackReason : undefined,
      }
    },
  )
  if (handle.cancelled) return null

  /* 7. teach_farmer -------------------------------------------------- */
  const lessonTitle = lowConfidence ? 'Take a clear leaf photo' : healthy ? 'Check your crop every week' : (sample?.lessonTitle ?? `Spot ${diagnosis.disease} early`)
  await step(
    at('teach_farmer'),
    { thought: 'Turning this case into a 3-card lesson so the farmer can spot it early next time.', call: `teach_farmer(topic=${q(lessonTitle)}, lang=${q(input.lang)}, cards=3, quiz=3)` },
    async () => ({ value: null, observation: `Lesson ready: "${lessonTitle}" · 3 cards + 3-question quiz · Farmer Academy` }),
  )

  /* 8. schedule_followup --------------------------------------------- */
  const followupLocal = `${addHoursLocal(`${nowLocal.slice(0, 10)}T07:00`, 5 * 24)}`
  await step(
    at('schedule_followup'),
    { thought: 'Booking a re-check so we know if the treatment worked.', call: `schedule_followup(days=5, at="07:00", lga=${q(place.name)})` },
    async () => {
      saveFollowup({ dueLocal: followupLocal, lga: place.name, disease: diagnosis.disease })
      return { value: null, observation: `Re-check on ${formatDay(followupLocal)}, 07:00 · reminder saved on this device` }
    },
  )
  if (handle.cancelled) return null

  /* Money ------------------------------------------------------------ */
  const sprayCure = cures.chemical ?? cures.organic
  const knapsacks = sprayCure?.dose.knapsacks ?? 0
  const labour = labourCost(knapsacks, LABOUR_PER_KNAPSACK)
  const productCost = sprayCure ? Math.round((sprayCure.dose.costMin + sprayCure.dose.costMax) / 2) : 0
  // Waiting only "saves" money when bad weather is known, not when the rain forecast is missing.
  const rainKnown = maxRainAhead(forecast.hours, forecast.nowIndex) !== null
  const delayRecommended = !lowConfidence && !healthy && rainKnown && !plan.safeNow
  const acres = toAcres(input.farmSize, input.unit)
  const value = cropValue(acres, econ.bagsPerAcre, econ.farmgatePerBag)
  const protect = lowConfidence ? 0 : costOfInaction(value, diagnosis.yield_loss_pct)

  return {
    input,
    sample,
    imageUrl,
    diagnosis,
    lowConfidence,
    healthy,
    place,
    forecast,
    plan,
    window,
    windowLabel,
    replanned,
    cures,
    money: {
      labour,
      productCost,
      timingSaved: delayRecommended ? timingSaving(productCost, labour) : 0,
      delayRecommended,
      cropValue: value,
      protect,
      // No spray cures a virus, so spraying has no "return": spend 0 gives multiple = null, which hides it.
      roi: returnOnSpend(cures.isVirus ? 0 : productCost + labour, protect),
      market: marketOut.market,
      bags,
      inputHub: marketOut.inputHub,
    },
    report,
    lessonTitle,
    followupLocal,
  }
}
