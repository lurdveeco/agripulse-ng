import { describe, expect, it } from 'vitest'
import { checkLabel, hasNafdacNumber, ingredientMatches, parseLabelDate, type LabelFields } from './labelCheck'

const TODAY = '2026-12-18'
const RECOMMENDED = ['emamectin benzoate']

const goodLabel: LabelFields = {
  productName: 'Sample Armyworm Control',
  activeIngredient: 'Emamectin benzoate',
  concentration: '5% WDG',
  nafdacNumber: 'NAFDAC Reg. No: A5-0123',
  batch: 'B2611',
  manufactureDate: '05/2026',
  expiryDate: '31/05/2028',
}

describe('checkLabel verdicts', () => {
  it('match: right ingredient, NAFDAC number, in date', () => {
    const r = checkLabel(goodLabel, RECOMMENDED, TODAY)
    expect(r.verdict).toBe('match')
    expect(r.expired).toBe(false)
    expect(r.daysToExpiry).toBeGreaterThan(500)
    expect(r.scratchCodeTip).toContain('scratch-code')
  })

  it('wrong active ingredient', () => {
    const r = checkLabel({ ...goodLabel, activeIngredient: 'Glyphosate 360 g/L SL' }, RECOMMENDED, TODAY)
    expect(r.verdict).toBe('wrong_ingredient')
    expect(r.reasons[0]).toContain('Glyphosate')
  })

  it('expired', () => {
    const r = checkLabel({ ...goodLabel, expiryDate: '30/06/2026' }, RECOMMENDED, TODAY)
    expect(r.verdict).toBe('expired_or_unregistered')
    expect(r.expired).toBe(true)
    expect(r.daysToExpiry).toBeLessThan(0)
  })

  it('expires today is still in date; yesterday is expired', () => {
    expect(checkLabel({ ...goodLabel, expiryDate: '2026-12-18' }, RECOMMENDED, TODAY).expired).toBe(false)
    expect(checkLabel({ ...goodLabel, expiryDate: '2026-12-17' }, RECOMMENDED, TODAY).expired).toBe(true)
  })

  it('no NAFDAC number printed', () => {
    const r = checkLabel({ ...goodLabel, nafdacNumber: '' }, RECOMMENDED, TODAY)
    expect(r.verdict).toBe('expired_or_unregistered')
    expect(r.reasons).toContain('No NAFDAC number printed.')
  })

  it('expired beats wrong ingredient (safety first)', () => {
    const r = checkLabel(
      { ...goodLabel, activeIngredient: 'Glyphosate', expiryDate: '01/01/2025' },
      RECOMMENDED,
      TODAY,
    )
    expect(r.verdict).toBe('expired_or_unregistered')
  })

  it("can't read the label", () => {
    expect(checkLabel(null, RECOMMENDED, TODAY).verdict).toBe('unreadable')
    expect(checkLabel({ productName: 'Something' }, RECOMMENDED, TODAY).verdict).toBe('unreadable')
  })

  it("unreadable when the expiry date can't be read", () => {
    expect(checkLabel({ ...goodLabel, expiryDate: 'smudged' }, RECOMMENDED, TODAY).verdict).toBe('unreadable')
  })

  it('accepts any of several recommended ingredients', () => {
    const r = checkLabel(
      { ...goodLabel, activeIngredient: 'Lambda-cyhalothrin 2.5% EC' },
      ['emamectin benzoate', 'lambda cyhalothrin'],
      TODAY,
    )
    expect(r.verdict).toBe('match')
  })
})

describe('label helpers', () => {
  it('matches ingredients regardless of case, hyphens and concentration', () => {
    expect(ingredientMatches('EMAMECTIN-BENZOATE 1.9% EC', 'emamectin benzoate')).toBe(true)
    expect(ingredientMatches('Mancozeb 80% WP', 'mancozeb')).toBe(true)
    expect(ingredientMatches('Cypermethrin', 'lambda-cyhalothrin')).toBe(false)
    expect(ingredientMatches('', 'mancozeb')).toBe(false)
  })

  it('parses label date formats (day first)', () => {
    expect(parseLabelDate('2027-03-31')).toBe('2027-03-31')
    expect(parseLabelDate('31/03/2027')).toBe('2027-03-31')
    expect(parseLabelDate('31.03.27')).toBe('2027-03-31')
    expect(parseLabelDate('02/2028')).toBe('2028-02-29')
    expect(parseLabelDate('MAR 2027')).toBe('2027-03-31')
    expect(parseLabelDate('31/02/2027')).toBeNull()
    expect(parseLabelDate('soon')).toBeNull()
  })

  it('recognises a printed NAFDAC number', () => {
    expect(hasNafdacNumber('A5-0123')).toBe(true)
    expect(hasNafdacNumber('NAFDAC Reg. No: A5-0123')).toBe(true)
    expect(hasNafdacNumber('NAFDAC No:')).toBe(false)
    expect(hasNafdacNumber(null)).toBe(false)
  })
})
