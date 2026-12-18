/**
 * Compress a plan into ONE SMS of at most 160 characters. Pure.
 *
 * 160 characters only holds for the GSM-7 alphabet. Yorùbá and Hausa tone
 * marks (ẹ, ọ, ṣ, ɓ, ƙ…) would force UCS-2 encoding, which cuts an SMS to
 * 70 characters, so diacritics are stripped and hooked letters mapped to
 * plain ones for the SMS. The full text with tone marks stays in the app.
 */

export const SMS_MAX = 160

export interface SmsPlanParts {
  /** e.g. "Fall Armyworm" */
  problem: string
  /** e.g. "Buy emamectin benzoate 250ml" */
  buy?: string
  /** e.g. "Mix 30ml per 15L knapsack" */
  mix?: string
  /** e.g. "Spray Tomorrow 07:00-09:00" */
  when?: string
  /** e.g. "Wear gloves+mask" */
  safety?: string
}

const HOOKED: Record<string, string> = {
  ɓ: 'b', Ɓ: 'B', ɗ: 'd', Ɗ: 'D', ƙ: 'k', Ƙ: 'K', ƴ: 'y', Ƴ: 'Y', ʼ: "'", '’': "'", '‘': "'",
  '–': '-', '—': '-', '…': '...', '₦': 'N', '“': '"', '”': '"', '×': 'x', '°': '',
}

/** Make text GSM-7 friendly: strip combining marks, map hooked letters and symbols. */
export function toSmsSafe(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/./gu, (c) => HOOKED[c] ?? c)
    .replace(/\s+/g, ' ')
    .trim()
}

/** Shorten common words to save characters. */
const ABBREVIATIONS: [RegExp, string][] = [
  [/\bTomorrow\b/g, 'Tmrw'],
  [/\bknapsacks?\b/gi, 'knap'],
  [/\bmillilit(re|er)s?\b/gi, 'ml'],
  [/\blit(re|er)s?\b/gi, 'L'],
  [/\band\b/g, '&'],
  [/\bminutes?\b/g, 'min'],
  [/\bhours?\b/g, 'h'],
]

function abbreviate(s: string): string {
  return ABBREVIATIONS.reduce((acc, [re, rep]) => acc.replace(re, rep), s)
}

/**
 * Build the SMS. Parts are added in priority order (problem, when, buy, mix,
 * safety) and only if they fit. If even the essentials are too long they are
 * abbreviated, then hard-cut with "...".
 */
export function buildSms(parts: SmsPlanParts, prefix = 'AgriPulse'): string {
  const clean = (s?: string) => (s ? toSmsSafe(s).replace(/[.\s]+$/, '') : '')
  const ordered = [clean(parts.problem), clean(parts.when), clean(parts.buy), clean(parts.mix), clean(parts.safety)]
    .filter(Boolean)

  const join = (items: string[]) => `${toSmsSafe(prefix)}: ${items.join('. ')}.`

  let picked: string[] = []
  for (const item of ordered) {
    const tryFull = [...picked, item]
    if (join(tryFull).length <= SMS_MAX) {
      picked = tryFull
      continue
    }
    const tryShort = [...picked, abbreviate(item)]
    if (join(tryShort).length <= SMS_MAX) picked = tryShort
  }

  let sms = join(picked.length ? picked : ordered.slice(0, 1).map(abbreviate))
  if (sms.length > SMS_MAX) sms = sms.slice(0, SMS_MAX - 3).trimEnd() + '...'
  return sms
}

/** True if every character is in the basic GSM-7 alphabet (so 160 chars fit in one SMS). */
export function isGsm7(text: string): boolean {
  return /^[A-Za-z0-9 @£$¥èéùìòÇØøÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ!"#¤%&'()*+,\-./:;<=>?¡ÄÖÑÜ§¿äöñüà\n\r]*$/.test(text)
}
