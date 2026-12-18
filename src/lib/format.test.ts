import { describe, expect, it } from 'vitest'
import { formatNaira, formatNairaSigned, PRICE_LABEL } from './format'

describe('formatNaira', () => {
  it('formats with ₦ and thousands separators', () => {
    expect(formatNaira(12345)).toBe('₦12,345')
    expect(formatNaira(190000)).toBe('₦190,000')
  })
  it('rounds to whole Naira', () => {
    expect(formatNaira(18499.6)).toBe('₦18,500')
  })
  it('handles zero, negatives and bad input', () => {
    expect(formatNaira(0)).toBe('₦0')
    expect(formatNaira(-2000)).toBe('−₦2,000')
    expect(formatNaira(Number.NaN)).toBe('₦0')
  })
  it('adds a plus sign for gains only', () => {
    expect(formatNairaSigned(190000)).toBe('+₦190,000')
    expect(formatNairaSigned(0)).toBe('₦0')
  })
  it('keeps the price label', () => {
    expect(PRICE_LABEL).toBe('indicative, Dec 2026')
  })
})
