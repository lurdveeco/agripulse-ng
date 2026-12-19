import { describe, expect, it } from 'vitest'
import { fallbackDiagnosis, validateDiagnosis } from './validateDiagnosis'

const treatment = (active: string) => ({
  product: `${active} 5% EC`,
  active_ingredient: active,
  registration_note: 'NAFDAC-registered active ingredient (sample)',
  price_min: 4500,
  price_max: 6000,
  unit: '250 ml bottle',
  dose_per_15l: '30 ml',
  steps: ['Mix 30 ml in one 15 L knapsack', 'Spray early morning', 'Wear gloves and a mask', 'Repeat after 7 days'],
})

const good = () => ({
  healthy: false,
  disease: 'Fall Armyworm',
  pathogen: 'Spodoptera frugiperda',
  confidence: 88,
  severity: 'Critical',
  symptoms: ['Ragged holes', 'Frass in the whorl'],
  leaf_area_pct: 35,
  lesions: [{ box_2d: [120, 200, 340, 460], label: 'feeding holes' }],
  yield_loss_pct: 30,
  organic: treatment('neem oil (azadirachtin)'),
  chemical: treatment('emamectin benzoate'),
  spray_cost_per_acre_naira: 15500,
  messages: { en: 'Spray tomorrow morning.', pcm: 'Spray am tomorrow morning.', yo: 'Fọ́n un ní òwúrọ̀ ọ̀la.', ha: 'Fesa gobe da safe.' },
})

describe('validateDiagnosis: valid input', () => {
  it('accepts a complete diagnosis', () => {
    const r = validateDiagnosis(good())
    expect(r.ok).toBe(true)
    expect(r.diagnosis.disease).toBe('Fall Armyworm')
    expect(r.diagnosis.source).toBe('gemini')
    expect(r.diagnosis.messages.yo).toBe('Fọ́n un ní òwúrọ̀ ọ̀la.')
  })

  it('records the source passed in', () => {
    expect(validateDiagnosis(good(), 'preset').diagnosis.source).toBe('preset')
  })
})

describe('validateDiagnosis: honest about doubt', () => {
  const alt = (disease: string, how_to_tell = 'Look under the leaf.') => ({ disease, how_to_tell })

  it('caps photo answers at 90% but leaves samples alone', () => {
    expect(validateDiagnosis({ ...good(), confidence: 98 }).diagnosis.confidence).toBe(90)
    expect(validateDiagnosis({ ...good(), confidence: 72 }).diagnosis.confidence).toBe(72)
    expect(validateDiagnosis({ ...good(), confidence: 98 }, 'preset').diagnosis.confidence).toBe(98)
  })

  it('old answers without alternatives are still valid', () => {
    const r = validateDiagnosis(good())
    expect(r.ok).toBe(true)
    expect(r.diagnosis).not.toHaveProperty('alternatives')
    expect(validateDiagnosis({ ...good(), alternatives: 'none' }).ok).toBe(true)
  })

  it('keeps at most 2 usable look-alikes and drops repeats of the diagnosis', () => {
    const r = validateDiagnosis({ ...good(), alternatives: [alt('fall armyworm'), alt('Stem Borer'), alt('No hint', ''), 7, alt('Stem borer'), alt('Grasshopper'), alt('Cutworm')] })
    expect(r.ok).toBe(true)
    expect(r.diagnosis.alternatives?.map((a) => a.disease)).toEqual(['Stem Borer', 'Grasshopper'])
  })
})

describe('validateDiagnosis: fallback cases', () => {
  it('bad severity → fallback', () => {
    const r = validateDiagnosis({ ...good(), severity: 'Severe' })
    expect(r.ok).toBe(false)
    expect(r.diagnosis).toEqual(fallbackDiagnosis())
    if (!r.ok) expect(r.errors.join()).toContain('severity')
  })

  it('confidence out of range → fallback', () => {
    expect(validateDiagnosis({ ...good(), confidence: 140 }).ok).toBe(false)
    expect(validateDiagnosis({ ...good(), confidence: -1 }).ok).toBe(false)
    expect(validateDiagnosis({ ...good(), confidence: '88' }).ok).toBe(false)
  })

  it('missing steps → fallback', () => {
    const bad = good()
    bad.chemical.steps = ['Spray it', 'Done']
    const r = validateDiagnosis(bad)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors.join()).toContain('chemical needs at least 3 steps')
  })

  it('missing treatment on a sick plant → fallback', () => {
    const { organic: _omit, ...rest } = good()
    expect(validateDiagnosis(rest).ok).toBe(false)
  })

  it('missing disease or English message → fallback', () => {
    expect(validateDiagnosis({ ...good(), disease: '  ' }).ok).toBe(false)
    expect(validateDiagnosis({ ...good(), messages: { yo: 'x' } }).ok).toBe(false)
  })

  it('non-object input → fallback', () => {
    expect(validateDiagnosis(null).ok).toBe(false)
    expect(validateDiagnosis('{"disease":"x"}').ok).toBe(false)
  })

  it('the fallback has zero confidence and no chemical advice', () => {
    const f = fallbackDiagnosis()
    expect(f.confidence).toBe(0)
    expect(f.chemical).toBeNull()
    expect(f.source).toBe('fallback')
  })
})

describe('validateDiagnosis: clamping', () => {
  it('clamps percentages, prices and boxes', () => {
    const raw = {
      ...good(),
      leaf_area_pct: 130,
      yield_loss_pct: -10,
      chemical: { ...treatment('emamectin benzoate'), price_min: 9000, price_max: 5000 },
      lesions: [{ box_2d: [900, 1200, 100, -50], label: 'spot' }, { box_2d: [1, 2], label: 'bad' }],
    }
    const r = validateDiagnosis(raw)
    expect(r.ok).toBe(true)
    expect(r.diagnosis.leaf_area_pct).toBe(100)
    expect(r.diagnosis.yield_loss_pct).toBe(0)
    expect(r.diagnosis.chemical?.price_min).toBe(5000)
    expect(r.diagnosis.chemical?.price_max).toBe(9000)
    expect(r.diagnosis.lesions).toEqual([{ box_2d: [100, 0, 900, 1000], label: 'spot' }])
  })

  it('trims more than 6 steps to 6', () => {
    const raw = good()
    raw.organic.steps = ['1', '2', '3', '4', '5', '6', '7', '8']
    expect(validateDiagnosis(raw).diagnosis.organic?.steps).toHaveLength(6)
  })

  it('fills missing translations with English', () => {
    const r = validateDiagnosis({ ...good(), messages: { en: 'Spray tomorrow.' } })
    expect(r.diagnosis.messages.ha).toBe('Spray tomorrow.')
  })

  it('a healthy leaf with a thin chemical answer is still accepted', () => {
    const r = validateDiagnosis({ ...good(), healthy: true, disease: 'Healthy', severity: 'Low', chemical: { ...good().chemical, steps: [] } })
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.diagnosis.chemical).toBeNull()
  })

  it('a healthy leaf needs no treatment', () => {
    const { organic: _o, chemical: _c, ...rest } = good()
    const r = validateDiagnosis({ ...rest, healthy: true, disease: 'Healthy', severity: 'Low' })
    expect(r.ok).toBe(true)
    expect(r.diagnosis.chemical).toBeNull()
  })
})
