// COPY of src/lib — edit the original and run `npm run sync:functions`.
/**
 * Fake-chemical guard: compare what was read off a product label with the
 * recommended active ingredient and today's date. Pure: `today` is passed in.
 *
 * Checks run safety-first:
 *   1. unreadable          – not enough of the label could be read (or no expiry date)
 *   2. expired_or_unregistered – past expiry, or no NAFDAC number printed
 *   3. wrong_ingredient    – active ingredient is not the one recommended
 *   4. match
 */

export interface LabelFields {
  productName?: string | null
  activeIngredient?: string | null
  concentration?: string | null
  nafdacNumber?: string | null
  batch?: string | null
  manufactureDate?: string | null
  expiryDate?: string | null
}

export type LabelVerdict = 'match' | 'wrong_ingredient' | 'expired_or_unregistered' | 'unreadable'

export interface LabelCheckResult {
  verdict: LabelVerdict
  reasons: string[]
  expired: boolean
  /** Days until expiry (negative if expired); null if unknown */
  daysToExpiry: number | null
  /** Always shown with the verdict */
  scratchCodeTip: string
}

export const SCRATCH_CODE_TIP = 'Use the scratch-code authentication on the pack if it has one.'

/** Lower-case letters and digits only: "Lambda-Cyhalothrin 2.5% EC" → "lambdacyhalothrin25ec". */
export function normaliseIngredient(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

/** Strip concentrations and formulation codes so "Emamectin benzoate 5% WDG" → "emamectinbenzoate". */
function coreIngredient(s: string): string {
  const cleaned = s
    .toLowerCase()
    .replace(/\d+(\.\d+)?\s*(%|g\/l|g\/kg|ml|g)/g, ' ')
    .replace(/\b(ec|sc|wp|wdg|wg|sl|ew|od|cs|dp|gr|ul)\b/g, ' ')
  return normaliseIngredient(cleaned)
}

export function ingredientMatches(found: string, recommended: string): boolean {
  const a = coreIngredient(found)
  const b = coreIngredient(recommended)
  if (!a || !b) return false
  return a === b || a.includes(b) || b.includes(a)
}

/**
 * Parse common label date formats to "YYYY-MM-DD".
 * Accepts 2027-03-31, 31/03/2027, 31-03-2027, 31.03.2027 (day first, as on
 * Nigerian labels), 03/2027 and MAR 2027 (month only → last day of the month).
 */
export function parseLabelDate(s: string | null | undefined): string | null {
  if (!s) return null
  const t = s.trim().toUpperCase()
  const p = (n: number) => String(n).padStart(2, '0')
  const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()
  const valid = (y: number, m: number, d: number) =>
    y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= lastDay(y, m)

  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (m) {
    const [y, mo, d] = [+m[1], +m[2], +m[3]]
    return valid(y, mo, d) ? `${y}-${p(mo)}-${p(d)}` : null
  }
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/)
  if (m) {
    const y = m[3].length === 2 ? 2000 + +m[3] : +m[3]
    const [d, mo] = [+m[1], +m[2]]
    return valid(y, mo, d) ? `${y}-${p(mo)}-${p(d)}` : null
  }
  m = t.match(/^(\d{1,2})[/.-](\d{4})$/)
  if (m) {
    const [mo, y] = [+m[1], +m[2]]
    return valid(y, mo, 1) ? `${y}-${p(mo)}-${p(lastDay(y, mo))}` : null
  }
  const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
  m = t.match(/^([A-Z]{3})[A-Z]*[\s.,-]*(\d{4})$/)
  if (m) {
    const mo = MONTHS.indexOf(m[1]) + 1
    const y = +m[2]
    return mo > 0 && valid(y, mo, 1) ? `${y}-${p(mo)}-${p(lastDay(y, mo))}` : null
  }
  return null
}

function daysBetween(fromIso: string, toIso: string): number {
  const ms = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((ms(toIso) - ms(fromIso)) / 86_400_000)
}

/** A NAFDAC number counts as printed if it has at least 4 characters including a digit. */
export function hasNafdacNumber(s: string | null | undefined): boolean {
  if (!s) return false
  const t = s.replace(/^\s*(nafdac)?\s*(reg(istration)?)?\.?\s*(no|number)?\.?[:\s]*/i, '').trim()
  return t.length >= 4 && /\d/.test(t)
}

/**
 * @param fields   what was read off the label (null if nothing could be read)
 * @param recommended  recommended active ingredient(s), e.g. ["emamectin benzoate"]
 * @param today    "YYYY-MM-DD"
 */
export function checkLabel(
  fields: LabelFields | null | undefined,
  recommended: string[],
  today: string,
): LabelCheckResult {
  const result = (verdict: LabelVerdict, reasons: string[], expired = false, daysToExpiry: number | null = null) => ({
    verdict,
    reasons,
    expired,
    daysToExpiry,
    scratchCodeTip: SCRATCH_CODE_TIP,
  })

  const active = fields?.activeIngredient?.trim() ?? ''
  const nafdacPrinted = hasNafdacNumber(fields?.nafdacNumber)
  const expiryRaw = fields?.expiryDate?.trim() ?? ''
  const expiry = parseLabelDate(expiryRaw)

  if (!fields || (!active && !nafdacPrinted && !expiryRaw)) {
    return result('unreadable', ["Can't read the label: retake the photo in good light, label filling the frame."])
  }

  const reasons: string[] = []
  let expired = false
  let daysToExpiry: number | null = null
  if (expiry) {
    daysToExpiry = daysBetween(today, expiry)
    expired = daysToExpiry < 0
    if (expired) reasons.push(`Expired on ${expiry}.`)
  }
  if (!nafdacPrinted) reasons.push('No NAFDAC number printed.')
  if (expired || !nafdacPrinted) return result('expired_or_unregistered', reasons, expired, daysToExpiry)

  if (!expiry) {
    return result('unreadable', ["Can't read the expiry date: retake the photo of the date stamp."])
  }
  if (!active) {
    return result('unreadable', ["Can't read the active ingredient: retake the photo of the label front."], false, daysToExpiry)
  }

  if (!recommended.some((r) => ingredientMatches(active, r))) {
    return result(
      'wrong_ingredient',
      [`Active ingredient is "${active}", but the plan recommends ${recommended.join(' or ')}.`],
      false,
      daysToExpiry,
    )
  }

  return result('match', ['Active ingredient matches the recommendation, NAFDAC number printed, in date.'], false, daysToExpiry)
}
