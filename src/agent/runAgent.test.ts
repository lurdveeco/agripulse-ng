import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import rawAnswers from '../../eval/raw-answers.json'
import { buildPlan } from '../lib/plan'
import { planSms } from '../lib/ussd'
import { toPlanInput } from './derive'
import { runAgent, type AgentStep, type RunResult } from './runAgent'

/**
 * Whole-agent safety checks from the F8 QA review. Every network call is faked:
 * nothing here reaches Supabase, Gemini or Open-Meteo.
 */
const answer = (name: string) => structuredClone(rawAnswers.answers.find((a) => a.image.includes(name))!.diagnosis) as Record<string, unknown>

let diagnosis: unknown
let rain: number | null
let saved: boolean

/** Calm, mild weather at 09:15 with the given rain chance in every hour. */
function weather() {
  const time = ['2026-12-19', '2026-12-20'].flatMap((d) => Array.from({ length: 24 }, (_, h) => `${d}T${String(h).padStart(2, '0')}:00`))
  return {
    current: { time: '2026-12-19T09:15', temperature_2m: 25, relative_humidity_2m: 40, wind_speed_10m: 5 },
    hourly: { time, precipitation_probability: time.map(() => rain), wind_speed_10m: time.map(() => 5), temperature_2m: time.map(() => 25) },
  }
}

beforeEach(() => {
  rain = 0
  saved = true
  // The agent keeps each step on screen for a moment; skip those short pauses but keep the real network timeouts.
  const realSetTimeout = globalThis.setTimeout
  vi.stubGlobal('setTimeout', (fn: () => void, ms = 0) => realSetTimeout(fn, ms < 1000 ? 0 : ms))
  vi.stubGlobal('fetch', async (input: unknown) => {
    const url = String(input)
    const body = url.includes('analyze-farm')
      ? { diagnosis, report: saved ? { id: '11111111-1111-1111-1111-111111111111' } : null }
      : url.includes('open-meteo')
        ? weather()
        : []
    return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })
  })
})
afterEach(() => vi.unstubAllGlobals())

async function run(d: unknown, extra: object = {}): Promise<{ r: RunResult; route: string; plan: string; sms: string }> {
  diagnosis = d
  let steps: AgentStep[] = []
  const r = await runAgent(
    { sampleId: null, photoDataUrl: 'data:image/jpeg;base64,AAAA', crop: 'Maize', farmSize: 1, unit: 'acres', placeId: 'ilorin-west', note: '', forceRain: false, offline: false, lang: 'en', ...extra } as Parameters<typeof runAgent>[0],
    (s) => (steps = s),
  )
  if (!r) throw new Error('run was cancelled')
  return {
    r,
    route: steps.find((s) => s.key === 'route_to_extension_desk')!.observation ?? '',
    plan: buildPlan(toPlanInput(r), 'en').join('\n'),
    sms: planSms(toPlanInput(r)),
  }
}

describe('healthy leaf', () => {
  it('gets no cures, no costs, no report and a "no spray" plan', async () => {
    saved = false
    const { r, route, plan, sms } = await run(answer('tomato-healthy'))
    expect(r.healthy).toBe(true)
    expect(r.cures).toMatchObject({ organic: null, chemical: null })
    expect(r.money).toMatchObject({ productCost: 0, labour: 0, timingSaved: 0, delayRecommended: false })
    expect(r.money.roi.multiple).toBeNull()
    expect(r.report).toMatchObject({ status: 'Not sent', savedTo: 'not saved' })
    expect(route).toContain('No report sent')
    expect(plan).toContain('No spray needed')
    expect(plan).not.toMatch(/Mix|spray now|mancozeb|copper/i)
    expect(sms).toContain('No spray needed')
  })

  it('an unsure "healthy" answer is treated as unclear, not as healthy', async () => {
    saved = false
    const { r, plan } = await run({ ...answer('tomato-healthy'), confidence: 45 })
    expect(r.healthy).toBe(false)
    expect(r.lowConfidence).toBe(true)
    expect(plan).toContain('Buy nothing yet')
  })
})

describe('extension desk wording', () => {
  it('says received only when the report was saved', async () => {
    const { r, route } = await run({ ...answer('own-maize'), confidence: 45 })
    expect(r.report).toMatchObject({ status: 'Received', savedTo: 'supabase' })
    expect(route).toContain('saved to Supabase')
  })

  it('says not sent below 40% confidence, and the plan promises no officer visit', async () => {
    saved = false
    const { r, route, plan } = await run({ ...answer('own-maize'), confidence: 30 })
    expect(r.report).toMatchObject({ status: 'Not sent', savedTo: 'not saved' })
    expect(route).toContain('Not sent')
    expect(plan).toContain('show the leaf to your LGA extension officer')
    expect(plan).not.toContain('officer will check')
  })

  it('says not sent when the report stayed on this device', async () => {
    const { r } = await run(null, { sampleId: 'maize-faw', offline: true })
    expect(r.report).toMatchObject({ status: 'Not sent', savedTo: 'device' })
  })
})

describe('uploaded photo of a sick leaf', () => {
  it('tells the farmer to check the label for the harvest wait', async () => {
    const { plan } = await run(answer('own-maize'))
    expect(plan).toContain('Check the label for how many days to wait before harvest.')
  })

  it('never says it is safe to spray when rain data is missing', async () => {
    rain = null
    const { r, plan } = await run(answer('own-maize'))
    expect(r.plan.safeNow).toBe(false)
    expect(r.window).toBeNull()
    expect(r.money.timingSaved).toBe(0)
    expect(plan).not.toContain('spray now')
  })
})

describe('look-alike diseases', () => {
  it('a confident answer with a look-alike keeps its advice but asks for confirmation', async () => {
    const { r, plan } = await run({ ...answer('own-maize'), alternatives: [{ disease: 'Stem Borer', how_to_tell: 'Look for rows of small round holes.' }] })
    expect(r.lowConfidence).toBe(false)
    expect(r.diagnosis.confidence).toBeLessThanOrEqual(90)
    expect(r.diagnosis.alternatives).toHaveLength(1)
    expect(plan).toContain('confirm with your LGA extension officer before you buy')
    expect(plan).toContain('Mix:')
  })
})

describe('virus', () => {
  it('shows no return on spraying', async () => {
    const { r } = await run(null, { sampleId: 'cassava-mosaic', crop: 'Cassava' })
    expect(r.cures.isVirus).toBe(true)
    expect(r.money.roi.multiple).toBeNull()
  })
})
