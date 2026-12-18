import { describe, expect, it } from 'vitest'
import { parseQuantity, planDose, toAcres, toHectares, type DoseInput } from './dose'

describe('parseQuantity', () => {
  it('reads ml, litres, grams and kilograms', () => {
    expect(parseQuantity('20 ml')).toEqual({ amount: 20, base: 'ml' })
    expect(parseQuantity('1 L bottle')).toEqual({ amount: 1000, base: 'ml' })
    expect(parseQuantity('1.5 litres')).toEqual({ amount: 1500, base: 'ml' })
    expect(parseQuantity('40 g')).toEqual({ amount: 40, base: 'g' })
    expect(parseQuantity('1 kg pack')).toEqual({ amount: 1000, base: 'g' })
  })
  it('returns null when there is no amount', () => {
    expect(parseQuantity('a handful')).toBeNull()
    expect(parseQuantity('')).toBeNull()
    expect(parseQuantity('0 ml')).toBeNull()
  })
})

const base: DoseInput = {
  farmSize: 1,
  unit: 'acres',
  dosePer15L: 30, // ml per knapsack
  packSize: 250, // ml per bottle
  priceMinPerPack: 4500,
  priceMaxPerPack: 6000,
}

describe('unit conversion', () => {
  it('converts hectares and plots to acres', () => {
    expect(toAcres(1, 'acres')).toBe(1)
    expect(toAcres(1, 'hectares')).toBeCloseTo(2.471, 3)
    expect(toAcres(10, 'plots')).toBeCloseTo(1.148, 3)
  })
  it('converts acres to hectares', () => {
    expect(toHectares(2.47105, 'acres')).toBeCloseTo(1, 5)
  })
  it('treats zero, negative and NaN sizes as 0', () => {
    expect(toAcres(0, 'acres')).toBe(0)
    expect(toAcres(-2, 'hectares')).toBe(0)
    expect(toAcres(Number.NaN, 'plots')).toBe(0)
  })
})

describe('planDose', () => {
  it('1 acre: 6 knapsacks, 180 ml, 1 bottle', () => {
    const p = planDose(base)
    // 0.4047 ha × 200 L = 80.9 L → 6 loads of 15 L
    expect(p.knapsacks).toBe(6)
    expect(p.productAmount).toBe(180)
    expect(p.packs).toBe(1)
    expect(p.costMin).toBe(4500)
    expect(p.costMax).toBe(6000)
  })

  it('1 hectare needs more than 1 acre', () => {
    const p = planDose({ ...base, farmSize: 1, unit: 'hectares' })
    expect(p.knapsacks).toBe(14) // 200 L / 15 = 13.3 → 14
    expect(p.productAmount).toBe(420)
    expect(p.packs).toBe(2)
    expect(p.costMax).toBe(12000)
  })

  it('scales with farm size', () => {
    const small = planDose({ ...base, farmSize: 2, unit: 'plots' })
    const big = planDose({ ...base, farmSize: 5, unit: 'acres' })
    expect(small.knapsacks).toBeLessThan(big.knapsacks)
    expect(big.knapsacks).toBe(27) // 2.023 ha × 200 / 15 = 26.98 → 27
  })

  it('rounds packs up, never down', () => {
    const p = planDose({ ...base, farmSize: 2, unit: 'acres' }) // 11 loads × 30 = 330 ml
    expect(p.productAmount).toBe(330)
    expect(p.packs).toBe(2)
  })

  it('swaps min and max price if reversed', () => {
    const p = planDose({ ...base, priceMinPerPack: 6000, priceMaxPerPack: 4500 })
    expect(p.costMin).toBe(4500)
    expect(p.costMax).toBe(6000)
  })

  it('a zero farm buys nothing', () => {
    const p = planDose({ ...base, farmSize: 0 })
    expect(p.knapsacks).toBe(0)
    expect(p.packs).toBe(0)
    expect(p.costMax).toBe(0)
  })

  it('caps absurd farm sizes', () => {
    const p = planDose({ ...base, farmSize: 100000, unit: 'hectares' })
    expect(p.capped).toBe(true)
    expect(p.hectares).toBe(500)
  })
})
