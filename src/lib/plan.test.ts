import { describe, expect, it } from 'vitest'
import { buildPlan, localizeWindow, planToText, type PlanInput } from './plan'
import { buildInvoice, invoiceToText, whatsappLink } from './invoice'

const base: PlanInput = {
  disease: 'Fall Armyworm',
  crop: 'Maize',
  severity: 'Critical',
  lowConfidence: false,
  isVirus: false,
  chemical: { active: 'emamectin benzoate', packs: 1, packUnit: '250 ml bottle', costMin: 4500, costMax: 6000, dose: '20 ml', knapsacks: 6, phiDays: 14 },
  organic: { active: 'azadirachtin (neem)', packs: 1, packUnit: '1 L bottle', costMin: 6500, costMax: 8500, dose: '50 ml', knapsacks: 6, phiDays: null },
  farm: '1 acre',
  windowLabel: 'Tomorrow 07:00–09:00',
  safeNow: false,
}

describe('buildPlan', () => {
  for (const lang of ['en', 'pcm', 'yo', 'ha', 'ig'] as const) {
    it(`${lang}: 5 steps with problem, buy, mix, when, safety`, () => {
      const steps = buildPlan(base, lang)
      expect(steps).toHaveLength(5)
      expect(steps[0]).toContain('Fall Armyworm')
      expect(steps[1]).toContain('₦4,500–₦6,000')
      expect(steps[2]).toContain('20 ml')
      expect(steps[3]).toContain('07:00–09:00')
      expect(steps[4]).toContain('14')
    })
  }

  it('uses local crop names and day words', () => {
    expect(buildPlan(base, 'yo')[0]).toContain('àgbàdo')
    expect(buildPlan(base, 'ha')[0]).toContain('masara')
    expect(buildPlan(base, 'yo')[3]).toContain('Lọ́la 07:00')
    expect(buildPlan(base, 'ha')[3]).toContain('Gobe 07:00')
    expect(buildPlan(base, 'ig')[0]).toContain('ọka')
    expect(buildPlan(base, 'ig')[3]).toContain('Echi 07:00')
  })

  it('says spray now when it is safe now', () => {
    expect(buildPlan({ ...base, safeNow: true, windowEnd: '11:00' }, 'en')[3]).toBe('When: spray now, before 11:00.')
  })

  it('says no safe time when there is no window', () => {
    expect(buildPlan({ ...base, windowLabel: null }, 'en')[3]).toContain('no safe time')
  })

  it('low confidence: buy nothing, do not spray', () => {
    const steps = buildPlan({ ...base, lowConfidence: true }, 'en')
    expect(steps[1]).toContain('Buy nothing yet')
    expect(steps[3]).toContain('do not spray')
    expect(steps.join(' ')).not.toContain('emamectin')
  })

  for (const lang of ['en', 'pcm', 'yo', 'ha', 'ig'] as const) {
    it(`${lang}: healthy leaf has nothing to buy, mix or spray`, () => {
      const text = buildPlan({ ...base, healthy: true }, lang).join(' ')
      expect(text).not.toMatch(/₦|emamectin|20 ml|07:00|undefined/)
    })

    it(`${lang}: unknown harvest wait adds a "check the label" line`, () => {
      const unknown = buildPlan({ ...base, chemical: { ...base.chemical!, phiDays: null } }, lang)[4]
      expect(unknown.length).toBeGreaterThan(buildPlan({ ...base, chemical: null, organic: null }, lang)[4].length)
    })
  }

  it('a possible look-alike asks for confirmation before buying, in every language', () => {
    for (const lang of ['en', 'pcm', 'yo', 'ha', 'ig'] as const) {
      expect(buildPlan({ ...base, confirm: true }, lang)[0].length).toBeGreaterThan(buildPlan(base, lang)[0].length)
      expect(buildPlan({ ...base, confirm: true }, lang)[0]).toContain('LGA')
    }
  })

  it('Igbo safety steps keep the numbers and never say to spray when unsure', () => {
    expect(buildPlan(base, 'ig')[2]).toMatch(/20 ml.*15.*6/)
    expect(buildPlan(base, 'ig')[4]).toContain('ụbọchị 14')
    expect(buildPlan({ ...base, lowConfidence: true }, 'ig').join(' ')).not.toMatch(/emamectin|fesaa/i)
  })

  it('virus: remove sick plants first', () => {
    expect(buildPlan({ ...base, isVirus: true }, 'en')[1].startsWith('Pull out and burn sick plants')).toBe(true)
  })

  it('localizeWindow leaves weekdays alone', () => {
    expect(localizeWindow('Sat 07:00–09:00', 'yo')).toBe('Sat 07:00–09:00')
  })

  it('planToText numbers the steps', () => {
    expect(planToText(['a', 'b'])).toContain('1. a\n2. b')
  })
})

describe('buildInvoice', () => {
  const inv = buildInvoice({
    hub: 'Mandate Market Agro-Input Zone, Ilorin',
    farm: '1 acre',
    date: '2026-12-18',
    suffix: 'ab12',
    acres: 1,
    chemical: { name: 'emamectin benzoate', packs: 1, packUnit: '250 ml bottle', priceMin: 4500, priceMax: 6000 },
    organic: { name: 'azadirachtin (neem)', packs: 2, packUnit: '1 L bottle', priceMin: 6500, priceMax: 8500 },
  })

  it('has chemical, organic, PPE and measuring set lines', () => {
    expect(inv.lines.map((l) => l.item)).toEqual([
      'emamectin benzoate',
      'azadirachtin (neem)',
      'PPE set (gloves, mask, goggles)',
      'Measuring cup and syringe set',
    ])
  })

  it('uses mid prices and sums the total', () => {
    expect(inv.lines[0].unitPrice).toBe(5250)
    expect(inv.lines[1].total).toBe(15000)
    expect(inv.total).toBe(5250 + 15000 + 4500 + 1500)
    expect(inv.number).toBe('AP-INV-20261218-AB12')
  })

  it('scales PPE sets with farm size', () => {
    const big = buildInvoice({ hub: 'x', farm: '12 acres', date: '2026-12-18', suffix: 'z', acres: 12 })
    expect(big.lines.find((l) => l.item.startsWith('PPE'))?.qty).toBe(3)
  })

  it('makes shareable text and a WhatsApp link without a phone number', () => {
    const text = invoiceToText(inv)
    expect(text).toContain('Total: ₦26,250')
    expect(whatsappLink(text).startsWith('https://wa.me/?text=')).toBe(true)
  })
})
