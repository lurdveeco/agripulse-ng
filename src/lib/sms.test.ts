import { describe, expect, it } from 'vitest'
import { buildSms, isGsm7, SMS_MAX, toSmsSafe, type SmsPlanParts } from './sms'

const plans: Record<string, SmsPlanParts> = {
  en: {
    problem: 'Fall Armyworm on maize',
    when: 'Spray Tomorrow 07:00–09:00',
    buy: 'Buy emamectin benzoate, 250 ml',
    mix: 'Mix 30 ml per 15 litre knapsack, 6 knapsacks',
    safety: 'Wear gloves and a mask',
  },
  pcm: {
    problem: 'Armyworm don enter your maize',
    when: 'Spray am tomorrow 07:00–09:00',
    buy: 'Buy emamectin benzoate 250ml',
    mix: 'Mix 30ml for one 15L knapsack, 6 knapsack',
    safety: 'Wear glove and mask',
  },
  yo: {
    problem: 'Kòkòrò Armyworm ti wọ àgbàdo rẹ',
    when: 'Fọ́n oògùn ní ọ̀la 07:00–09:00',
    buy: 'Ra emamectin benzoate 250ml',
    mix: 'Pò 30ml sínú omi 15L, ìgbà mẹ́fà',
    safety: 'Wọ ìbọ̀wọ́ àti ìbòjú',
  },
  ha: {
    problem: 'Tsutsar Armyworm ta shiga masararka',
    when: 'Ka fesa gobe 07:00–09:00',
    buy: 'Sayi emamectin benzoate 250ml',
    mix: 'Gauraya 30ml a cikin ruwa 15L, sau shida',
    safety: 'Saka safar hannu da takunkumi ƙwarai ɗan ɓangare',
  },
}

describe('buildSms', () => {
  for (const [lang, parts] of Object.entries(plans)) {
    it(`${lang}: fits in one SMS (≤ 160 chars, GSM-7)`, () => {
      const sms = buildSms(parts)
      expect(sms.length).toBeLessThanOrEqual(SMS_MAX)
      expect(isGsm7(sms)).toBe(true)
      expect(sms.startsWith('AgriPulse: ')).toBe(true)
    })
  }

  it('keeps the problem and WHEN to spray first', () => {
    const sms = buildSms(plans.en)
    expect(sms).toContain('Fall Armyworm on maize')
    expect(sms).toContain('07:00-09:00')
  })

  it('drops low-priority parts instead of overflowing', () => {
    const sms = buildSms({ ...plans.en, safety: 'x'.repeat(200) })
    expect(sms.length).toBeLessThanOrEqual(SMS_MAX)
    expect(sms).not.toContain('xxxx')
  })

  it('hard-cuts a single huge problem text', () => {
    const sms = buildSms({ problem: 'Very long problem description '.repeat(20) })
    expect(sms.length).toBe(SMS_MAX)
    expect(sms.endsWith('...')).toBe(true)
  })

  it('handles an empty plan', () => {
    expect(buildSms({ problem: '' }).length).toBeLessThanOrEqual(SMS_MAX)
  })
})

describe('toSmsSafe', () => {
  it('strips Yorùbá tone marks and Hausa hooked letters', () => {
    expect(toSmsSafe('Fọ́n oògùn ní ọ̀la')).toBe('Fon oogun ni ola')
    expect(toSmsSafe('ƙwarai ɗan ɓangare')).toBe('kwarai dan bangare')
  })
  it('maps ₦ and dashes', () => {
    expect(toSmsSafe('₦18,500 – save')).toBe('N18,500 - save')
  })
})
