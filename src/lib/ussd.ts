/**
 * Feature-phone mode: USSD screens for *347*24# and the one-SMS plan. Pure.
 * USSD screens hold about 182 characters of plain (GSM-7) text.
 */
import { formatNaira } from './format'
import type { BestMarket } from './market'
import type { PlanInput } from './plan'
import { buildSms, toSmsSafe, type SmsPlanParts } from './sms'
import { formatWindowLabel, maxRainAhead, SPRAY_RULES, isNight, type SprayPlan } from './sprayWindow'
import type { Forecast } from './openMeteo'

export const USSD_CODE = '*347*24#'
export const USSD_MAX = 182

export const MAIN_MENU = ['AgriPulse NG', '1. Report sick crop', '2. Spray weather today', '3. Market prices', '0. Exit'].join('\n')

export const REPORT_CHOICES = [
  { key: '1', sampleId: 'maize-faw', label: 'Maize: holes in leaves' },
  { key: '2', sampleId: 'cassava-mosaic', label: 'Cassava: yellow, twisted leaves' },
  { key: '3', sampleId: 'tomato-blight', label: 'Tomato: brown ringed spots' },
] as const

export const REPORT_MENU = ['Report sick crop:', ...REPORT_CHOICES.map((c) => `${c.key}. ${c.label}`), '0. Back'].join('\n')

/** Plain GSM-7 text, capped to one USSD screen. */
export function fitScreen(text: string, max = USSD_MAX): string {
  const lines = text.split('\n').map((l) => toSmsSafe(l))
  const out = lines.join('\n')
  return out.length <= max ? out : out.slice(0, max - 3).trimEnd() + '...'
}

const short = (label: string) => label.replace('Tomorrow', 'Tmrw')

export interface SprayFacts {
  place: string
  safeNow: boolean
  windowLabel: string | null
  /** Null when the forecast has no rain value */
  rainPct: number | null
  windKmh: number
  tempC: number
  night: boolean
  estimate: boolean
  savedNaira?: number
  /** Set when the last photo gives no reason to spray, whatever the weather */
  hold?: SprayHold
}

export type SprayHold = 'healthy' | 'unclear'

/** The facts behind the spray decision, from the same forecast and plan the app uses. */
export function sprayFacts(place: string, forecast: Forecast, plan: SprayPlan, savedNaira?: number, hold?: SprayHold): SprayFacts {
  const now = forecast.hours[forecast.nowIndex]
  const nowTime = now?.time ?? forecast.observedAt
  return {
    place,
    safeNow: plan.safeNow,
    windowLabel: plan.window ? formatWindowLabel(plan.window, nowTime) : null,
    rainPct: maxRainAhead(forecast.hours, forecast.nowIndex),
    windKmh: Math.round(now?.windKmh ?? forecast.current.windKmh),
    tempC: Math.round(now?.tempC ?? forecast.current.tempC),
    night: isNight(nowTime),
    estimate: forecast.source !== 'open-meteo',
    savedNaira,
    hold,
  }
}

/** Option 2: the real spray decision on one screen. */
export function sprayScreen(f: SprayFacts): string {
  if (f.hold === 'healthy') return fitScreen(`${f.place}: NO SPRAY NEEDED\nYour last leaf photo looks healthy.\n0. Back`)
  if (f.hold === 'unclear') return fitScreen(`${f.place}: DO NOT SPRAY YET\nThe leaf photo was not clear. Retake it in daylight.\n0. Back`)
  const est = f.estimate ? ' (estimate)' : ''
  if (f.safeNow) {
    return fitScreen(
      [`${f.place}: SAFE TO SPRAY NOW${est}`, `Rain ${f.rainPct}% next 3h, wind ${f.windKmh}km/h, ${f.tempC}C`, f.windowLabel ? `Window: ${short(f.windowLabel)}` : '', '0. Back']
        .filter(Boolean)
        .join('\n'),
    )
  }
  const reason =
    f.rainPct !== null && f.rainPct >= SPRAY_RULES.rainUnsafePct
      ? `Rain ${f.rainPct}% in next 3h`
      : f.windKmh >= SPRAY_RULES.windUnsafeKmh
        ? `Wind ${f.windKmh}km/h, spray drifts`
        : f.tempC > SPRAY_RULES.tempUnsafeC
          ? `Too hot (${f.tempC}C)`
          : f.night
            ? 'Too dark now'
            : f.rainPct === null
              ? 'Rain forecast missing'
              : 'Weather not safe'
  return fitScreen(
    [
      `${f.place}: DO NOT SPRAY NOW${est}`,
      reason,
      f.windowLabel ? `Best: ${short(f.windowLabel)}` : 'No safe 2h window in 48h',
      f.savedNaira ? `Waiting saves ${formatNaira(f.savedNaira)}` : '',
      '0. Back',
    ]
      .filter(Boolean)
      .join('\n'),
  )
}

/** Option 3: hub prices per 100 kg bag after transport, best first. */
export function marketScreen(crop: string, farmgatePerBag: number, market: BestMarket): string {
  const rows = [...market.rows].sort((a, b) => b.netPerBag - a.netPerBag).slice(0, 3)
  const lines = [
    `${crop}, per 100kg bag, after transport (indicative Dec 2026):`,
    `Farmgate ${formatNaira(farmgatePerBag)}`,
    ...rows.map((r) => `${r.hub.name.split(',')[0]} ${formatNaira(r.netPerBag)}`),
    market.hub ? `Best: ${market.hub.name.split(',')[0]} +${formatNaira(market.gainPerBag)}/bag` : 'Best: sell at farmgate',
  ]
  return fitScreen(lines.join('\n'))
}

/** Option 1 result: the routing receipt. Says "sent" only when the report was saved online. */
export function reportScreen(id: string, disease: string, lga: string, saved: boolean): string {
  if (!saved) return fitScreen([`Not sent. Report ${id}`, `${disease} in ${lga}: kept on this phone only (no connection).`, '0. Main menu'].join('\n'))
  return fitScreen([`Received. Report ${id}`, `${disease} sent to ${lga} Extension Desk (sample).`, 'Scout 20 plants in a W today.', '0. Main menu'].join('\n'))
}

/** The plan compressed to ONE SMS of 160 characters or fewer. */
export function smsPartsFromPlan(p: PlanInput): SmsPlanParts {
  if (p.lowConfidence) {
    return { problem: `Unclear photo of ${p.crop}`, when: 'Retake 1 leaf in daylight', safety: 'Or show it to your LGA extension officer' }
  }
  if (p.healthy) {
    return { problem: `${p.crop} leaf looks healthy`, when: 'No spray needed', safety: 'Check 20 plants in a W every week' }
  }
  const cure = p.chemical ?? p.organic
  const when = p.isVirus
    ? 'Pull out sick plants, replant clean stems'
    : p.safeNow && p.windowEnd
      ? `Spray now, before ${p.windowEnd}`
      : p.windowLabel
        ? `Spray ${p.windowLabel}`
        : 'No safe spray time in 48h, wait'
  return {
    problem: `${p.disease} on ${p.crop}`,
    when,
    buy: cure ? `Buy ${cure.packs}x${cure.packUnit} ${cure.active}` : undefined,
    // PlanCure.dose is the amount per 15 L knapsack (e.g. "20 ml")
    mix: cure ? `Mix ${/15\s*L/i.test(cure.dose) ? cure.dose : `${cure.dose} per 15L knapsack`}` : undefined,
    safety: 'Gloves+mask, read label',
  }
}

export function planSms(p: PlanInput): string {
  return buildSms(smsPartsFromPlan(p))
}
