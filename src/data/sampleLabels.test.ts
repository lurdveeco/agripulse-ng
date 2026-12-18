import { describe, expect, it } from 'vitest'
import { checkLabel } from '../lib/labelCheck'
import { concentrationFrom, sampleLabels } from './sampleLabels'
import { SAMPLES } from './samples'

const TODAY = '2026-12-18'

describe('sample labels', () => {
  for (const s of SAMPLES) {
    const chem = s.cures.chemical
    const [good, expired] = sampleLabels(chem.active_ingredient, concentrationFrom(chem.product))

    it(`${s.id}: good label matches the recommendation`, () => {
      expect(checkLabel(good.fields, [chem.active_ingredient], TODAY).verdict).toBe('match')
    })

    it(`${s.id}: expired label is caught`, () => {
      const r = checkLabel(expired.fields, [chem.active_ingredient], TODAY)
      expect(r.verdict).toBe('expired_or_unregistered')
      expect(r.expired).toBe(true)
    })

    it(`${s.id}: good label is the wrong ingredient for a different cure`, () => {
      expect(checkLabel(good.fields, ['lambda-cyhalothrin'], TODAY).verdict).toBe('wrong_ingredient')
    })
  }

  it('reads concentration from product names', () => {
    expect(concentrationFrom('Mancozeb 80% WP')).toBe('80% WP')
    expect(concentrationFrom('Emamectin benzoate 1.9% EC')).toBe('1.9% EC')
    expect(concentrationFrom('Imidacloprid 200 SL, for whitefly')).toBe('200 SL')
  })
})
