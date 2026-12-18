import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { handleAnalyze, handleCheckLabel, handleMarkVisited, lagosToday, type AnalyzeDeps, type LabelDeps } from './handlers.ts'
import { SAMPLES } from '../../../src/data/samples'

const IMG = 'data:image/jpeg;base64,QUJD'
const PLACE = { crop: 'Maize', lga: 'Ilorin West', state: 'Kwara', lat: 8.48, lon: 4.55 }
const geminiReply = (obj: unknown) => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] })

function analyzeDeps(over: Partial<AnalyzeDeps> = {}): AnalyzeDeps {
  return {
    apiKey: 'test-key',
    model: undefined,
    post: vi.fn(async () => geminiReply(SAMPLES[0].preset)),
    insertReport: vi.fn(async () => ({ id: '11111111-1111-1111-1111-111111111111' })),
    ...over,
  }
}

describe('analyze-farm handler', () => {
  it('rejects bad input', async () => {
    expect((await handleAnalyze({}, analyzeDeps())).status).toBe(400)
    expect((await handleAnalyze({ ...PLACE, lat: 51.5, image: IMG }, analyzeDeps())).status).toBe(400)
    expect((await handleAnalyze({ ...PLACE, image: 'https://x/y.jpg' }, analyzeDeps())).body.fallbackReason).toMatch(/data URL/)
  })

  it('diagnoses with Gemini, validates, and saves the report (private fields separate)', async () => {
    const deps = analyzeDeps()
    const r = await handleAnalyze({ ...PLACE, image: IMG, note: 'holes in leaves' }, deps)
    expect(r.status).toBe(200)
    expect(r.body.saved).toBe(true)
    expect((r.body.diagnosis as { source: string }).source).toBe('gemini')
    const [row, priv] = (deps.insertReport as ReturnType<typeof vi.fn>).mock.calls[0]
    expect(row).not.toHaveProperty('farmer_note')
    expect(row).not.toHaveProperty('diagnosis')
    expect(priv.farmer_note).toBe('holes in leaves')
    expect(priv.source).toBe('gemini')
    // the key goes in a header argument, never in the URL
    const [url, key] = (deps.post as ReturnType<typeof vi.fn>).mock.calls[0]
    expect(url).not.toContain('test-key')
    expect(key).toBe('test-key')
  })

  it('uses a structured fallback when there is no key, and saves nothing', async () => {
    const deps = analyzeDeps({ apiKey: undefined })
    const r = await handleAnalyze({ ...PLACE, image: IMG }, deps)
    expect(r.status).toBe(200)
    expect(r.body.fallbackReason).toMatch(/GEMINI_API_KEY/)
    expect((r.body.diagnosis as { source: string }).source).toBe('fallback')
    expect(deps.insertReport).not.toHaveBeenCalled()
  })

  it('falls back on an invalid Gemini answer', async () => {
    const deps = analyzeDeps({ post: vi.fn(async () => geminiReply({ ...SAMPLES[0].preset, severity: 'Huge' })) })
    const r = await handleAnalyze({ ...PLACE, image: IMG }, deps)
    expect(r.body.fallbackReason).toMatch(/Invalid answer/)
    expect(r.body.saved).toBe(false)
  })

  it('falls back when Gemini errors', async () => {
    const deps = analyzeDeps({ post: vi.fn(async () => { throw new Error('Gemini HTTP 429') }) })
    const r = await handleAnalyze({ ...PLACE, image: IMG }, deps)
    expect(r.body.fallbackReason).toBe('Gemini HTTP 429')
  })

  it('does not save low-confidence or healthy results', async () => {
    const low = analyzeDeps({ post: vi.fn(async () => geminiReply({ ...SAMPLES[0].preset, confidence: 30 })) })
    expect((await handleAnalyze({ ...PLACE, image: IMG }, low)).body.saved).toBe(false)
    const healthy = analyzeDeps({ post: vi.fn(async () => geminiReply({ ...SAMPLES[0].preset, healthy: true, disease: 'Healthy' })) })
    expect((await handleAnalyze({ ...PLACE, image: IMG }, healthy)).body.saved).toBe(false)
  })

  it('presets skip Gemini and save with source=preset', async () => {
    const deps = analyzeDeps()
    const r = await handleAnalyze({ ...PLACE, preset: SAMPLES[1].preset }, deps)
    expect(deps.post).not.toHaveBeenCalled()
    expect(r.body.saved).toBe(true)
    expect((deps.insertReport as ReturnType<typeof vi.fn>).mock.calls[0][1].source).toBe('preset')
  })

  it('still replies with the diagnosis if the database insert fails', async () => {
    const deps = analyzeDeps({ insertReport: vi.fn(async () => { throw new Error('db down') }) })
    const r = await handleAnalyze({ ...PLACE, preset: SAMPLES[0].preset }, deps)
    expect(r.status).toBe(200)
    expect(r.body.saved).toBe(false)
    expect(r.body.saveError).toBe('db down')
  })
})

describe('check-label handler', () => {
  const deps = (reply: unknown, over: Partial<LabelDeps> = {}): LabelDeps => ({
    apiKey: 'k',
    model: undefined,
    post: vi.fn(async () => geminiReply(reply)),
    insertLabelCheck: vi.fn(async () => {}),
    now: () => Date.parse('2026-12-18T10:00:00Z'),
    ...over,
  })
  const label = {
    readable: true, productName: 'Emamectin Benzoate 1.9% EC', activeIngredient: 'Emamectin benzoate', concentration: '1.9% EC',
    nafdacNumber: 'A5-1234', batch: 'B1', manufactureDate: '11/2026', expiryDate: '10/2028',
  }

  it('matches a good label and logs the check', async () => {
    const d = deps(label)
    const r = await handleCheckLabel({ image: IMG, recommended: ['emamectin benzoate'] }, d)
    expect((r.body.result as { verdict: string }).verdict).toBe('match')
    expect(d.insertLabelCheck).toHaveBeenCalledWith({ verdict: 'match', active_ingredient: 'Emamectin benzoate', expired: false })
  })

  it('catches an expired label using Lagos today', async () => {
    const r = await handleCheckLabel({ image: IMG, recommended: ['emamectin benzoate'] }, deps({ ...label, expiryDate: '05/2025' }))
    expect((r.body.result as { verdict: string }).verdict).toBe('expired_or_unregistered')
    expect(r.body.today).toBe('2026-12-18')
  })

  it('says unreadable when Gemini cannot read it or there is no key', async () => {
    expect(((await handleCheckLabel({ image: IMG, recommended: [] }, deps({ readable: false }))).body.result as { verdict: string }).verdict).toBe('unreadable')
    const r = await handleCheckLabel({ image: IMG, recommended: [] }, deps(label, { apiKey: undefined }))
    expect((r.body.result as { verdict: string }).verdict).toBe('unreadable')
    expect(r.body.fallbackReason).toMatch(/GEMINI_API_KEY/)
  })

  it('Lagos date rolls over at 23:00 UTC', () => {
    expect(lagosToday(Date.parse('2026-12-18T22:59:00Z'))).toBe('2026-12-18')
    expect(lagosToday(Date.parse('2026-12-18T23:00:00Z'))).toBe('2026-12-19')
  })
})

describe('mark-visited handler', () => {
  it('validates the id and reports not found', async () => {
    const markVisited = vi.fn(async (id: string) => id.startsWith('1'))
    expect((await handleMarkVisited({ id: 'x' }, { markVisited })).status).toBe(400)
    expect((await handleMarkVisited({ id: '11111111-1111-1111-1111-111111111111' }, { markVisited })).status).toBe(200)
    expect((await handleMarkVisited({ id: '21111111-1111-1111-1111-111111111111' }, { markVisited })).status).toBe(404)
  })
})

describe('shared copies and seed', () => {
  it('the _shared copies match src/lib (run npm run sync:functions)', () => {
    for (const f of ['validateDiagnosis.ts', 'labelCheck.ts', 'gemini.ts']) {
      const src = readFileSync(new URL(`../../../src/lib/${f}`, import.meta.url), 'utf8')
      const copy = readFileSync(new URL(`./${f}`, import.meta.url), 'utf8')
      expect(copy.endsWith(src), f).toBe(true)
    }
  })

  it('seed.sql has the same 12 sample reports, all marked sample', () => {
    const sql = readFileSync(new URL('../../seed.sql', import.meta.url), 'utf8')
    const rows = sql.match(/^\s*\(now\(\).*\)[,;]\s*$/gm) ?? []
    expect(rows).toHaveLength(12)
    for (const r of rows) expect(r).toMatch(/,\s*true\)[,;]\s*$/)
  })

  it('migration keeps private columns off the public, Realtime table', () => {
    const sql = readFileSync(new URL('../../migrations/20261218120000_init.sql', import.meta.url), 'utf8')
    const pub = sql.slice(sql.indexOf('create table public.farm_reports'), sql.indexOf('create table public.farm_report_private'))
    expect(pub).not.toMatch(/farmer_note|diagnosis/)
    expect(sql).toMatch(/enable row level security/)
    expect(sql).toMatch(/supabase_realtime add table public\.farm_reports/)
    expect(sql).not.toMatch(/for (insert|update|delete)/i)
  })
})
