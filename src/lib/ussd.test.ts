import { describe, expect, it } from 'vitest'
import { bestMarket } from './market'
import type { PlanInput } from './plan'
import { isGsm7, SMS_MAX } from './sms'
import { MAIN_MENU, marketScreen, planSms, REPORT_MENU, reportScreen, sprayScreen, USSD_MAX, type SprayFacts } from './ussd'

const base: SprayFacts = {
  place: 'Ilorin West',
  safeNow: false,
  windowLabel: 'Tomorrow 07:00–09:00',
  rainPct: 70,
  windKmh: 6,
  tempC: 30,
  night: false,
  estimate: false,
  savedNaira: 8250,
}

const plan: PlanInput = {
  disease: 'Fall Armyworm',
  crop: 'Maize',
  severity: 'Critical',
  lowConfidence: false,
  isVirus: false,
  chemical: { active: 'emamectin benzoate', packs: 1, packUnit: '250 ml bottle', costMin: 4500, costMax: 6000, dose: '20 ml per 15 L knapsack', knapsacks: 6, phiDays: 7 },
  organic: null,
  farm: '1 acre',
  windowLabel: 'Tomorrow 07:00–09:00',
  safeNow: false,
  windowEnd: '09:00',
}

describe('USSD screens', () => {
  it('menus fit one screen', () => {
    for (const s of [MAIN_MENU, REPORT_MENU]) expect(s.length).toBeLessThanOrEqual(USSD_MAX)
    expect(MAIN_MENU).toContain('2. Spray weather today')
  })

  it('option 2 says DO NOT SPRAY with the reason and the best window', () => {
    const s = sprayScreen(base)
    expect(s).toContain('DO NOT SPRAY NOW')
    expect(s).toContain('Rain 70% in next 3h')
    expect(s).toContain('Best: Tmrw 07:00-09:00')
    expect(s).toContain('Waiting saves N8,250')
    expect(s.length).toBeLessThanOrEqual(USSD_MAX)
    expect(isGsm7(s)).toBe(true)
  })

  it('picks wind, heat or night as the reason when rain is fine', () => {
    expect(sprayScreen({ ...base, rainPct: 10, windKmh: 24 })).toContain('Wind 24km/h')
    expect(sprayScreen({ ...base, rainPct: 10, tempC: 36 })).toContain('Too hot (36C)')
    expect(sprayScreen({ ...base, rainPct: 10, night: true })).toContain('Too dark now')
    expect(sprayScreen({ ...base, windowLabel: null })).toContain('No safe 2h window in 48h')
  })

  it('says SAFE TO SPRAY NOW and marks offline estimates', () => {
    const s = sprayScreen({ ...base, safeNow: true, rainPct: 5, windowLabel: 'Today 15:00–17:00', estimate: true })
    expect(s).toContain('SAFE TO SPRAY NOW (estimate)')
    expect(s).toContain('Window: Today 15:00-17:00')
  })

  it('option 3 lists net hub prices, best first', () => {
    const m = bestMarket(60000, [
      { id: 'a', name: 'Mandate Market, Ilorin', pricePerBag: 71500, transportPerBag: 2000 },
      { id: 'b', name: 'Mile 12 Market, Lagos', pricePerBag: 78000, transportPerBag: 4000 },
    ], 20)
    const s = marketScreen('Maize', 60000, m)
    expect(s).toContain('Farmgate N60,000')
    expect(s.indexOf('Mile 12 Market N74,000')).toBeLessThan(s.indexOf('Mandate Market N69,500'))
    expect(s).toContain('Best: Mile 12 Market +N14,000/bag')
    expect(s.length).toBeLessThanOrEqual(USSD_MAX)
  })

  it('option 1 gives a routing receipt', () => {
    expect(reportScreen('SIM-1A2B3C', 'Fall Armyworm', 'Oyun', true)).toContain('sent to Oyun Extension Desk (sample)')
  })

  it('option 1 says "Not sent" when the report stayed on the phone', () => {
    const s = reportScreen('SIM-1A2B3C', 'Fall Armyworm', 'Oyun', false)
    expect(s).toContain('Not sent')
    expect(s).not.toContain('Received')
  })

  it('option 2 never says safe for a healthy or unclear leaf, or with rain unknown', () => {
    const safe = { ...base, safeNow: true, rainPct: 5 }
    expect(sprayScreen({ ...safe, hold: 'healthy' })).toContain('NO SPRAY NEEDED')
    expect(sprayScreen({ ...safe, hold: 'unclear' })).toContain('DO NOT SPRAY YET')
    expect(sprayScreen({ ...base, rainPct: null, windowLabel: null })).toContain('Rain forecast missing')
  })
})

describe('one-SMS plan', () => {
  it('fits 160 GSM-7 characters with problem and spray time first', () => {
    const s = planSms(plan)
    expect(s.length).toBeLessThanOrEqual(SMS_MAX)
    expect(isGsm7(s)).toBe(true)
    expect(s).toMatch(/^AgriPulse: Fall Armyworm on Maize\. Spray (Tomorrow|Tmrw) 07:00-09:00\./)
    expect(s).toContain('Gloves+mask')
    expect(planSms({ ...plan, chemical: { ...plan.chemical!, dose: '20 ml' } })).toMatch(/Mix 20 ml per 15L knap(sack)?/)
  })

  it('healthy leaf: no spray needed', () => {
    const s = planSms({ ...plan, healthy: true })
    expect(s).toContain('No spray needed')
    expect(s).not.toMatch(/Mix|emamectin|Gloves/)
    expect(s.length).toBeLessThanOrEqual(SMS_MAX)
  })

  it('handles virus and low-confidence plans', () => {
    expect(planSms({ ...plan, isVirus: true, disease: 'Cassava Mosaic Disease', crop: 'Cassava' })).toContain('Pull out sick plants')
    const low = planSms({ ...plan, lowConfidence: true })
    expect(low).toContain('Unclear photo of Maize')
    expect(low).not.toContain('emamectin')
  })
})
