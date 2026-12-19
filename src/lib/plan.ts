/**
 * The farmer's numbered plan in English, Pidgin, Yorùbá, Hausa and Igbo. Pure.
 * Steps: problem, what to buy, how to mix, WHEN to spray, safety.
 * Igbo is AI translated. Yorùbá, Hausa and Igbo should be checked by a native speaker before judging.
 */
import { formatNaira } from './format'
import type { Severity } from './validateDiagnosis'

export type PlanLang = 'en' | 'pcm' | 'yo' | 'ha' | 'ig'

export interface PlanCure {
  active: string
  packs: number
  packUnit: string
  costMin: number
  costMax: number
  dose: string
  knapsacks: number
  phiDays: number | null
}

export interface PlanInput {
  disease: string
  crop: string
  severity: Severity
  lowConfidence: boolean
  /** A confident "healthy" answer: nothing to buy or spray */
  healthy?: boolean
  /** A look-alike disease is possible: ask for confirmation before buying */
  confirm?: boolean
  isVirus: boolean
  chemical: PlanCure | null
  organic: PlanCure | null
  /** e.g. "1 acre" */
  farm: string
  /** English window label, e.g. "Tomorrow 07:00–09:00", or null if none */
  windowLabel: string | null
  safeNow: boolean
  /** "HH:mm" end of the window when spraying now */
  windowEnd?: string
}

const CROP: Record<PlanLang, Record<string, string>> = {
  en: {},
  pcm: {},
  yo: { Maize: 'àgbàdo', Cassava: 'ẹ̀gẹ́', Yam: 'iṣu', Rice: 'ìrẹsì', Tomato: 'tòmátì', Soybeans: 'sóyà', Sorghum: 'ọkà bàbà', Cowpea: 'ẹ̀wà' },
  ha: { Maize: 'masara', Cassava: 'rogo', Yam: 'doya', Rice: 'shinkafa', Tomato: 'tumatir', Soybeans: 'waken soya', Sorghum: 'dawa', Cowpea: 'wake' },
  ig: { Maize: 'ọka', Cassava: 'akpụ', Yam: 'ji', Rice: 'osikapa', Cowpea: 'agwa' },
}

const SEV: Record<PlanLang, Record<Severity, string>> = {
  en: { Low: 'low', Moderate: 'moderate', Critical: 'critical' },
  pcm: { Low: 'small', Moderate: 'medium', Critical: 'serious' },
  yo: { Low: 'kékeré', Moderate: 'àárín', Critical: 'líle' },
  ha: { Low: 'kaɗan', Moderate: 'matsakaici', Critical: 'mai tsanani' },
  ig: { Low: 'obere', Moderate: 'nke ọkara', Critical: 'dị oke njọ' },
}

const DAY: Record<PlanLang, { Today: string; Tomorrow: string }> = {
  en: { Today: 'Today', Tomorrow: 'Tomorrow' },
  pcm: { Today: 'Today', Tomorrow: 'Tomorrow' },
  yo: { Today: 'Lónìí', Tomorrow: 'Lọ́la' },
  ha: { Today: 'Yau', Tomorrow: 'Gobe' },
  ig: { Today: 'Taa', Tomorrow: 'Echi' },
}

/** Translate the leading "Today"/"Tomorrow" of a window label. */
export function localizeWindow(label: string, lang: PlanLang): string {
  return label.replace(/^(Today|Tomorrow)\b/, (m) => DAY[lang][m as 'Today' | 'Tomorrow'])
}

const price = (c: PlanCure) => `${formatNaira(c.costMin)}–${formatNaira(c.costMax)}`

type T = {
  problem: (p: PlanInput, crop: string, sev: string) => string
  problemUnclear: string
  buy: (chem: PlanCure | null, org: PlanCure | null) => string
  buyNothing: string
  virusFirst: string
  mix: (c: PlanCure, farm: string) => string
  mixNone: string
  when: (w: string) => string
  whenNow: (end: string) => string
  whenNone: string
  whenWait: string
  safety: (phi: number | null) => string
  safetyWait: string
  /** Added when the days to wait before harvest are not known */
  phiUnknown: string
  /** Added to the problem step when another disease looks similar */
  confirmFirst: string
  healthy: (crop: string) => string[]
}

const TEXT: Record<PlanLang, T> = {
  en: {
    problem: (p, crop, sev) => `Problem: ${p.disease} on your ${crop.toLowerCase()} (${sev}).`,
    problemUnclear: 'Problem: not clear from this photo.',
    buy: (c, o) =>
      [
        c ? `Buy: ${c.packs} × ${c.packUnit} of ${c.active} (about ${price(c)})` : null,
        o ? `${c ? 'or' : 'Buy:'} ${o.packs} × ${o.packUnit} of ${o.active} (organic, about ${price(o)})` : null,
      ]
        .filter(Boolean)
        .join(' ') + '.',
    buyNothing: 'Buy nothing yet. Retake the photo in daylight, or show the leaf to your LGA extension officer.',
    virusFirst: 'Pull out and burn sick plants, then replant clean resistant stems.',
    mix: (c, farm) => `Mix: ${c.dose} in one 15 L knapsack. You need ${c.knapsacks} knapsacks for ${farm}.`,
    mixNone: 'Mix: do not mix any chemical until the problem is confirmed.',
    when: (w) => `When: spray ${w}.`,
    whenNow: (end) => `When: spray now, before ${end}.`,
    whenNone: 'When: no safe time in the next 48 hours. Check again tomorrow.',
    whenWait: 'When: do not spray yet.',
    safety: (phi) => `Safety: wear gloves and a mask, keep children away.${phi ? ` Wait ${phi} days before harvest.` : ''}`,
    safetyWait: 'Safety: keep chemicals locked away until the problem is confirmed.',
    phiUnknown: 'Check the label for how many days to wait before harvest.',
    confirmFirst: 'It could be another disease: confirm with your LGA extension officer before you buy.',
    healthy: (crop) => [
      `Your ${crop.toLowerCase()} leaf looks healthy.`,
      'No spray needed. Buy nothing.',
      'Check 20 plants in a W shape every week.',
      'Take a new photo if you see spots, holes or yellow leaves.',
    ],
  },
  pcm: {
    problem: (p, crop, sev) => `Wahala: ${p.disease} don enter your ${crop.toLowerCase()} (${sev}).`,
    problemUnclear: 'Wahala: the picture no clear.',
    buy: (c, o) =>
      [
        c ? `Buy: ${c.packs} × ${c.packUnit} of ${c.active} (about ${price(c)})` : null,
        o ? `${c ? 'or' : 'Buy:'} ${o.packs} × ${o.packUnit} of ${o.active} (organic, about ${price(o)})` : null,
      ]
        .filter(Boolean)
        .join(' ') + '.',
    buyNothing: 'No buy anything yet. Snap the leaf again for daylight, or show am to your LGA extension officer.',
    virusFirst: 'Pull the sick plants comot, burn dem, then plant clean stem wey fit resist am.',
    mix: (c, farm) => `Mix: ${c.dose} inside one 15 litre knapsack. You go need ${c.knapsacks} knapsack for ${farm}.`,
    mixNone: 'Mix: no mix any chemical until dem confirm wetin dey worry the plant.',
    when: (w) => `When: spray ${w}.`,
    whenNow: (end) => `When: spray now, before ${end}.`,
    whenNone: 'When: no safe time for the next 48 hours. Check again tomorrow.',
    whenWait: 'When: no spray yet.',
    safety: (phi) => `Safety: wear glove and mask, make pikin no come near.${phi ? ` Wait ${phi} days before you harvest.` : ''}`,
    safetyWait: 'Safety: lock the chemical for one place until dem confirm the problem.',
    phiUnknown: 'Check the label for how many days to wait before you harvest.',
    confirmFirst: 'E fit be another sickness: confirm with your LGA extension officer before you buy.',
    healthy: (crop) => [
      `Your ${crop.toLowerCase()} leaf dey healthy.`,
      'No need to spray. No buy anything.',
      'Check 20 plants for W shape every week.',
      'Snap new picture if you see spot, hole or yellow leaf.',
    ],
  },
  yo: {
    problem: (p, crop, sev) => `Ìṣòro: ${p.disease} ló kọlu ${crop} rẹ (${sev}).`,
    problemUnclear: 'Ìṣòro: fọ́tò yìí kò ṣe kedere.',
    buy: (c, o) =>
      [
        c ? `Ra: ${c.packs} × ${c.packUnit} ${c.active} (nǹkan bí ${price(c)})` : null,
        o ? `${c ? 'tàbí' : 'Ra:'} ${o.packs} × ${o.packUnit} ${o.active} (ti àdánidá, nǹkan bí ${price(o)})` : null,
      ]
        .filter(Boolean)
        .join(' ') + '.',
    buyNothing: 'Má ṣe ra nǹkankan síbẹ̀. Ya fọ́tò ewé náà lẹ́ẹ̀kan sí i ní ojúmọmọ, tàbí fi ewé náà han òṣìṣẹ́ àgbẹ̀ LGA rẹ.',
    virusFirst: 'Fa àwọn igi tó ń ṣàìsàn tu, kí o sun wọ́n, lẹ́yìn náà gbin igi tó mọ́ tó lè dènà àrùn náà.',
    mix: (c, farm) => `Bí a ṣe ń pò: pò ${c.dose} sínú omi lítà 15 inú ẹ̀rọ ìfọ́nká kan. O nílò ẹ̀rọ ${c.knapsacks} fún oko ${farm}.`,
    mixNone: 'Bí a ṣe ń pò: má ṣe po oògùn kankan títí a ó fi mọ ohun tó ń ṣe é dájú.',
    when: (w) => `Ìgbà wo: fọ́n ní ${w}.`,
    whenNow: (end) => `Ìgbà wo: fọ́n báyìí, kí ó tó di ${end}.`,
    whenNone: 'Ìgbà wo: kò sí àkókò tó dára láàrin wákàtí 48. Tún ṣàyẹ̀wò lọ́la.',
    whenWait: 'Ìgbà wo: má ṣe fọ́n síbẹ̀.',
    safety: (phi) => `Ààbò: wọ ìbọ̀wọ́ àti ìbòmú, pa àwọn ọmọdé mọ́ kúrò.${phi ? ` Dúró ọjọ́ ${phi} kí o tó kórè.` : ''}`,
    safetyWait: 'Ààbò: ti oògùn pa mọ́ títí a ó fi mọ ìṣòro náà dájú.',
    phiUnknown: 'Wo àkọlé ara oògùn náà fún iye ọjọ́ tí o máa dúró kí o tó kórè.',
    confirmFirst: 'Ó lè jẹ́ àrùn mìíràn: jẹ́ kí òṣìṣẹ́ àgbẹ̀ LGA rẹ jẹ́rìí sí i kí o tó ra oògùn.',
    healthy: (crop) => [
      `Ewé ${crop} rẹ dára, kò sí àmì àrùn.`,
      'Kò nílò fífọ́n oògùn. Má ṣe ra nǹkankan.',
      'Yẹ igi 20 wò ní ìlà W lọ́sọ̀ọ̀sẹ̀.',
      'Ya fọ́tò tuntun bí o bá rí àbàwọ́n, ihò tàbí ewé ofeefee.',
    ],
  },
  ha: {
    problem: (p, crop, sev) => `Matsala: ${p.disease} ta kama ${crop} ɗinka (${sev}).`,
    problemUnclear: 'Matsala: hoton bai fito sosai ba.',
    buy: (c, o) =>
      [
        c ? `Saya: ${c.packs} × ${c.packUnit} na ${c.active} (kusan ${price(c)})` : null,
        o ? `${c ? 'ko' : 'Saya:'} ${o.packs} × ${o.packUnit} na ${o.active} (na halitta, kusan ${price(o)})` : null,
      ]
        .filter(Boolean)
        .join(' ') + '.',
    buyNothing: "Kada ka sayi komai tukuna. Sake ɗaukar hoton ganye da hasken rana, ko ka nuna wa jami'in gona na LGA ganyen.",
    virusFirst: 'Cire shukokin da suka kamu ka ƙone su, sannan ka shuka sabbin iri masu jure cutar.',
    mix: (c, farm) => `Gaurayawa: zuba ${c.dose} a cikin ruwa lita 15 na injin feshi ɗaya. Kana bukatar cika ${c.knapsacks} don gonar ${farm}.`,
    mixNone: 'Gaurayawa: kada ka gauraya kowane magani sai an tabbatar da cutar.',
    when: (w) => `Yaushe: ka fesa ${w}.`,
    whenNow: (end) => `Yaushe: ka fesa yanzu, kafin ${end}.`,
    whenNone: 'Yaushe: babu lokaci mai kyau cikin awa 48. Sake dubawa gobe.',
    whenWait: 'Yaushe: kada ka fesa tukuna.',
    safety: (phi) => `Tsaro: saka safar hannu da takunkumi, ka nisantar da yara.${phi ? ` Jira kwana ${phi} kafin girbi.` : ''}`,
    safetyWait: 'Tsaro: ajiye magunguna a kulle har sai an tabbatar da cutar.',
    phiUnknown: 'Duba takardar maganin don sanin kwanakin da za ka jira kafin girbi.',
    confirmFirst: "Zai iya zama wata cuta dabam: tabbatar da jami'in gona na LGA kafin ka saya.",
    healthy: (crop) => [
      `Ganyen ${crop} ɗinka yana da lafiya.`,
      'Ba a bukatar feshi. Kada ka sayi komai.',
      'Duba shuka 20 a siffar W kowane mako.',
      'Ɗauki sabon hoto idan ka ga tabo, ramuka ko ganye mai rawaya.',
    ],
  },
  // AI translated; needs a native speaker's check.
  ig: {
    problem: (p, crop, sev) => `Nsogbu: ${p.disease} abanyela na ${crop} gị (${sev}).`,
    problemUnclear: 'Nsogbu: foto a edoghị anya.',
    buy: (c, o) =>
      [
        c ? `Zụta: ${c.packs} × ${c.packUnit} nke ${c.active} (ihe dị ka ${price(c)})` : null,
        o ? `${c ? 'ma ọ bụ' : 'Zụta:'} ${o.packs} × ${o.packUnit} nke ${o.active} (nke sitere n’okike, ihe dị ka ${price(o)})` : null,
      ]
        .filter(Boolean)
        .join(' ') + '.',
    buyNothing: 'Azụla ihe ọ bụla ugbu a. See foto akwụkwọ ahụ ọzọ n’ìhè ụbọchị, ma ọ bụ gosi ya onye ndụmọdụ ọrụ ugbo nke LGA gị.',
    virusFirst: 'Hopụ osisi ndị na-arịa ọrịa, kpọọ ha ọkụ, wee kụọ osisi dị ọcha nke na-eguzogide ọrịa ahụ.',
    mix: (c, farm) => `Ngwakọta: tinye ${c.dose} na mmiri lita 15 n’otu igwe mgbasa ọgwụ. Ị ga-ejuputa igwe ahụ ugboro ${c.knapsacks} maka ugbo ${farm}.`,
    mixNone: 'Ngwakọta: agwakọtala ọgwụ ọ bụla ruo mgbe a matara nsogbu ahụ nke ọma.',
    when: (w) => `Oge: fesaa ọgwụ ${w}.`,
    whenNow: (end) => `Oge: fesaa ọgwụ ugbu a, tupu ${end}.`,
    whenNone: 'Oge: enweghị oge dị mma n’ime awa 48 na-abịa. Lelee ọzọ echi.',
    whenWait: 'Oge: afesala ọgwụ ugbu a.',
    safety: (phi) => `Nchekwa: yiri uwe aka na ihe mkpuchi ihu, mee ka ụmụaka nọrọ ebe dị anya.${phi ? ` Chere ụbọchị ${phi} tupu i wee ihe ubi.` : ''}`,
    safetyWait: 'Nchekwa: kpọchie ọgwụ ruo mgbe a matara nsogbu ahụ nke ọma.',
    phiUnknown: 'Gụọ ihe e dere n’ahụ ọgwụ ka ị mara ụbọchị ole ị ga-eche tupu i wee ihe ubi.',
    confirmFirst: 'O nwere ike ịbụ ọrịa ọzọ: jụọ onye ndụmọdụ ọrụ ugbo nke LGA gị tupu ị zụọ ọgwụ.',
    healthy: (crop) => [
      `Akwụkwọ ${crop} gị dị mma.`,
      'Ọ dịghị mkpa ịfesa ọgwụ. Azụla ihe ọ bụla.',
      'Lelee osisi 20 n’ụdị W kwa izu.',
      'See foto ọhụrụ ma ọ bụrụ na ị hụ ntụpọ, oghere ma ọ bụ akwụkwọ na-acha odo odo.',
    ],
  },
}

/** The numbered plan steps in one language: 5 for a problem, 4 for a healthy leaf. */
export function buildPlan(p: PlanInput, lang: PlanLang): string[] {
  const t = TEXT[lang]
  if (p.lowConfidence) return [t.problemUnclear, t.buyNothing, t.mixNone, t.whenWait, t.safetyWait]

  const crop = CROP[lang][p.crop] ?? p.crop
  if (p.healthy) return t.healthy(crop)

  const spray = p.chemical ?? p.organic
  const buy = (p.isVirus ? `${t.virusFirst} ` : '') + (p.chemical || p.organic ? t.buy(p.chemical, p.organic) : '')
  const when = p.safeNow && p.windowEnd ? t.whenNow(p.windowEnd) : p.windowLabel ? t.when(localizeWindow(p.windowLabel, lang)) : t.whenNone
  return [
    t.problem(p, crop, SEV[lang][p.severity]) + (p.confirm ? ` ${t.confirmFirst}` : ''),
    buy.trim(),
    spray ? t.mix(spray, p.farm) : t.mixNone,
    when,
    t.safety(spray?.phiDays ?? null) + (spray && spray.phiDays === null ? ` ${t.phiUnknown}` : ''),
  ]
}

/** Plain text for WhatsApp, numbered. */
export function planToText(steps: string[], title = 'AgriPulse NG plan'): string {
  return `${title}\n${steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n(Sample advice. Verify dosage with a certified agro-dealer.)`
}
