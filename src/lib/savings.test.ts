import { describe, expect, it } from 'vitest'
import { costOfInaction, cropValue, labourCost, returnOnSpend, timingSaving } from './savings'

describe('timingSaving', () => {
  it('is product cost for the farm plus labour', () => {
    expect(timingSaving(15500, 3000)).toBe(18500)
  })
  it('ignores negative or invalid inputs', () => {
    expect(timingSaving(-100, 3000)).toBe(3000)
    expect(timingSaving(Number.NaN, Number.NaN)).toBe(0)
  })
})

describe('labourCost and cropValue', () => {
  it('labour = knapsacks × rate', () => {
    expect(labourCost(6, 500)).toBe(3000)
  })
  it('crop value = acres × bags per acre × price per bag', () => {
    expect(cropValue(1, 20, 60000)).toBe(1_200_000)
    expect(cropValue(0.5, 20, 60000)).toBe(600_000)
  })
})

describe('costOfInaction', () => {
  it('is yield loss % of crop value', () => {
    expect(costOfInaction(1_200_000, 25)).toBe(300_000)
  })
  it('clamps loss to 0–100%', () => {
    expect(costOfInaction(1000, 150)).toBe(1000)
    expect(costOfInaction(1000, -5)).toBe(0)
  })
})

describe('returnOnSpend', () => {
  it('computes the return multiple to one decimal', () => {
    expect(returnOnSpend(18500, 310000)).toEqual({ spend: 18500, protect: 310000, multiple: 16.8 })
  })
  it('gives null multiple when spend is zero', () => {
    expect(returnOnSpend(0, 310000).multiple).toBeNull()
  })
})
