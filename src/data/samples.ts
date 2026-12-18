/**
 * The 3 one-click SAMPLE leaves. Each is a drawn SVG (viewBox 0 0 1000 1000,
 * so drawing coordinates ARE box_2d coordinates) with a full offline answer.
 * Lesion boxes are generated from the same spot list that draws the symptoms,
 * so they sit exactly on the drawn spots.
 */
import type { Crop } from './crops'
import type { Lesion, Messages, Severity, Treatment } from '../lib/validateDiagnosis'

export type SampleId = 'maize-faw' | 'cassava-mosaic' | 'tomato-blight'

export interface CureSpec {
  /** Generic description, no brand names */
  product: string
  active_ingredient: string
  registration_note: string
  dosePer15L: number
  doseUnit: 'ml' | 'g'
  packSize: number
  packLabel: string
  priceMin: number
  priceMax: number
  timeOfDay: string
  repeatDays: number | null
  ppe: string
  /** Pre-harvest interval, days */
  phiDays: number | null
  disposal: string
  /** Shown before the dosing steps, e.g. "Remove infected plants" */
  firstSteps: string[]
}

export interface Sample {
  id: SampleId
  label: string
  crop: Crop
  svg: string
  /** Raw preset in the same shape Gemini returns; validated at run time */
  preset: {
    healthy: boolean
    disease: string
    pathogen: string
    confidence: number
    severity: Severity
    symptoms: string[]
    leaf_area_pct: number
    lesions: Lesion[]
    yield_loss_pct: number
    organic: Treatment
    chemical: Treatment
    spray_cost_per_acre_naira: number
    messages: Messages
  }
  cures: { organic: CureSpec; chemical: CureSpec }
  isVirus: boolean
  /** Short lesson topic for teach_farmer */
  lessonTitle: string
}

/* ------------------------------------------------------------------ */
/* Drawing helpers                                                     */
/* ------------------------------------------------------------------ */

type Box = [number, number, number, number]
const r = (n: number) => Math.round(n)
/** Box around a circle-ish spot: [ymin, xmin, ymax, xmax] */
const boxAround = (cx: number, cy: number, rx: number, ry = rx, pad = 8): Box => [
  r(cy - ry - pad),
  r(cx - rx - pad),
  r(cy + ry + pad),
  r(cx + rx + pad),
]
/** Union of boxes */
const union = (...bs: Box[]): Box => [
  Math.min(...bs.map((b) => b[0])),
  Math.min(...bs.map((b) => b[1])),
  Math.max(...bs.map((b) => b[2])),
  Math.max(...bs.map((b) => b[3])),
]

const svgWrap = (body: string, bg1: string, bg2: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000">` +
  `<defs><radialGradient id="bg" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></radialGradient>` +
  `<linearGradient id="leaf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4f9d3a"/><stop offset="1" stop-color="#2f6f2a"/></linearGradient></defs>` +
  `<rect width="1000" height="1000" fill="url(#bg)"/>${body}</svg>`

export const svgToDataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

/* ------------------------------------------------------------------ */
/* Maize – Fall Armyworm                                                */
/* ------------------------------------------------------------------ */

function maize(): { svg: string; lesions: Lesion[] } {
  const holes = [
    { cx: 430, cy: 290, rx: 38, ry: 26 },
    { cx: 478, cy: 345, rx: 30, ry: 21 },
    { cx: 405, cy: 365, rx: 22, ry: 17 },
  ]
  const panes = [
    { cx: 565, cy: 520, rx: 58, ry: 38 },
    { cx: 452, cy: 585, rx: 44, ry: 28 },
  ]
  const frass = [
    [452, 690], [470, 702], [488, 694], [462, 716], [495, 712], [478, 724], [505, 700],
  ]
  const larva = { cx: 545, cy: 815, len: 150 }

  let body =
    `<path d="M500 30 C 650 210 665 700 525 975 L 478 975 C 338 700 352 210 500 30 Z" fill="url(#leaf)" stroke="#24561f" stroke-width="6"/>` +
    `<path d="M500 60 C 520 380 515 700 502 970" stroke="#a9d18e" stroke-width="7" fill="none" opacity="0.8"/>`
  for (let i = 0; i < 9; i++) {
    const y = 150 + i * 90
    body += `<path d="M${430 - i} ${y} C 440 ${y + 60} 450 ${y + 120} 455 ${y + 170}" stroke="#3d8233" stroke-width="3" fill="none" opacity="0.5"/>`
  }
  for (const h of holes) {
    body += `<ellipse cx="${h.cx}" cy="${h.cy}" rx="${h.rx}" ry="${h.ry}" fill="#2b1d12" stroke="#8a6a3a" stroke-width="5" stroke-dasharray="7 5"/>`
  }
  for (const p of panes) {
    body += `<ellipse cx="${p.cx}" cy="${p.cy}" rx="${p.rx}" ry="${p.ry}" fill="#efe8b8" opacity="0.85" stroke="#cfc48a" stroke-width="3"/>`
  }
  for (const [x, y] of frass) body += `<circle cx="${x}" cy="${y}" r="7" fill="#5a3b1c"/>`
  // Larva: segmented body, dark head with the inverted-Y mark
  const segs = 8
  for (let i = 0; i < segs; i++) {
    const x = larva.cx - larva.len / 2 + (i * larva.len) / (segs - 1)
    const y = larva.cy + Math.sin(i * 0.8) * 6
    body += `<circle cx="${r(x)}" cy="${r(y)}" r="15" fill="${i % 2 ? '#7a5a36' : '#8b6a42'}" stroke="#4a3320" stroke-width="2"/>`
    body += `<circle cx="${r(x)}" cy="${r(y - 6)}" r="2.5" fill="#1c140c"/>`
  }
  const hx = larva.cx + larva.len / 2 + 14
  body += `<circle cx="${hx}" cy="${larva.cy}" r="17" fill="#2b1d12"/><path d="M${hx - 6} ${larva.cy + 8} L${hx} ${larva.cy - 6} L${hx + 6} ${larva.cy + 8} M${hx} ${larva.cy - 6} L${hx} ${larva.cy - 12}" stroke="#e8dcc0" stroke-width="2.5" fill="none"/>`

  const lesions: Lesion[] = [
    { box_2d: union(...holes.map((h) => boxAround(h.cx, h.cy, h.rx, h.ry))), label: 'Feeding holes' },
    ...panes.map((p) => ({ box_2d: boxAround(p.cx, p.cy, p.rx, p.ry), label: 'Windowpane damage' })),
    { box_2d: union(...frass.map(([x, y]) => boxAround(x, y, 7))), label: 'Frass' },
    {
      box_2d: [larva.cy - 30, larva.cx - larva.len / 2 - 22, larva.cy + 30, hx + 25] as Box,
      label: 'Armyworm larva',
    },
  ]
  return { svg: svgWrap(body, '#5b4a35', '#2a2118'), lesions }
}

/* ------------------------------------------------------------------ */
/* Cassava – Mosaic                                                     */
/* ------------------------------------------------------------------ */

function cassava(): { svg: string; lesions: Lesion[] } {
  const cx = 500
  const cy = 640
  const angles = [-165, -137, -113, -90, -67, -43, -15]
  const twistedIndex = 5
  const lobeLen = 300
  const rad = (d: number) => (d * Math.PI) / 180
  const at = (a: number, dist: number) => [cx + dist * Math.cos(rad(a)), cy + dist * Math.sin(rad(a))]

  let body = `<path d="M${cx} ${cy} C 520 780 530 900 540 990" stroke="#7a3b2a" stroke-width="16" fill="none"/>`
  angles.forEach((a, i) => {
    const [lx, ly] = at(a, lobeLen / 2 + 30)
    if (i === twistedIndex) {
      // Twisted, distorted leaflet drawn as a wavy path
      const [x1, y1] = at(a, 40)
      const [x2, y2] = at(a, lobeLen + 20)
      const [wx1, wy1] = at(a + 14, 150)
      const [wx2, wy2] = at(a - 16, 240)
      body += `<path d="M${r(x1)} ${r(y1)} Q ${r(wx1)} ${r(wy1)} ${r((x1 + x2) / 2)} ${r((y1 + y2) / 2)} T ${r(x2)} ${r(y2)} Q ${r(wx2) - 30} ${r(wy2)} ${r(x1)} ${r(y1)} Z" fill="#6f9a3a" stroke="#3c5f20" stroke-width="5"/>`
    } else {
      body += `<ellipse cx="${r(lx)}" cy="${r(ly)}" rx="${lobeLen / 2}" ry="44" transform="rotate(${a} ${r(lx)} ${r(ly)})" fill="url(#leaf)" stroke="#24561f" stroke-width="5"/>`
      const [m1x, m1y] = at(a, 40)
      const [m2x, m2y] = at(a, lobeLen + 20)
      body += `<line x1="${r(m1x)}" y1="${r(m1y)}" x2="${r(m2x)}" y2="${r(m2y)}" stroke="#b5d69a" stroke-width="4" opacity="0.7"/>`
    }
  })
  // Yellow mosaic mottling on several leaflets
  const mottles: { x: number; y: number; rr: number }[] = []
  const mottleAt: [number, number, number][] = [
    [1, 150, 30], [1, 245, 24], [2, 200, 32], [3, 130, 26], [3, 255, 30], [4, 190, 28], [6, 215, 30],
  ]
  for (const [li, dist, rr] of mottleAt) {
    const [x, y] = at(angles[li], dist)
    mottles.push({ x, y, rr })
    body += `<circle cx="${r(x)}" cy="${r(y)}" r="${rr}" fill="#e9dc4f" opacity="0.85"/>`
    body += `<circle cx="${r(x + rr * 0.4)}" cy="${r(y - rr * 0.3)}" r="${r(rr * 0.5)}" fill="#f4ec8c" opacity="0.8"/>`
  }
  // Whiteflies near a leaflet tip
  const flies = [
    [600, 300], [628, 322], [585, 335], [645, 290],
  ]
  for (const [x, y] of flies) {
    body += `<ellipse cx="${x - 7}" cy="${y}" rx="9" ry="5" fill="#ffffff" transform="rotate(-25 ${x - 7} ${y})"/>`
    body += `<ellipse cx="${x + 7}" cy="${y}" rx="9" ry="5" fill="#ffffff" transform="rotate(25 ${x + 7} ${y})"/>`
    body += `<ellipse cx="${x}" cy="${y + 2}" rx="3" ry="6" fill="#f2e7a0"/>`
  }

  const [tx1, ty1] = at(angles[twistedIndex], 40)
  const [tx2, ty2] = at(angles[twistedIndex], lobeLen + 20)
  const lesions: Lesion[] = [
    { box_2d: union(boxAround(mottles[0].x, mottles[0].y, mottles[0].rr), boxAround(mottles[1].x, mottles[1].y, mottles[1].rr)), label: 'Yellow mosaic' },
    { box_2d: union(boxAround(mottles[3].x, mottles[3].y, mottles[3].rr), boxAround(mottles[4].x, mottles[4].y, mottles[4].rr)), label: 'Yellow mosaic' },
    { box_2d: boxAround(mottles[6].x, mottles[6].y, mottles[6].rr), label: 'Mottling' },
    { box_2d: union(boxAround(tx1, ty1, 30), boxAround(tx2, ty2, 40)), label: 'Twisted leaflet' },
    { box_2d: union(...flies.map(([x, y]) => boxAround(x, y, 16, 8))), label: 'Whiteflies' },
  ]
  return { svg: svgWrap(body, '#5d4b36', '#2b2219'), lesions }
}

/* ------------------------------------------------------------------ */
/* Tomato – Early Blight                                                */
/* ------------------------------------------------------------------ */

function tomato(): { svg: string; lesions: Lesion[] } {
  const leaflets = [
    { cx: 500, cy: 225, rx: 95, ry: 140, rot: 0 },
    { cx: 320, cy: 385, rx: 150, ry: 78, rot: -28 },
    { cx: 680, cy: 395, rx: 150, ry: 78, rot: 28 },
    { cx: 335, cy: 605, rx: 140, ry: 72, rot: -18 },
    { cx: 665, cy: 595, rx: 140, ry: 72, rot: 18 },
    { cx: 390, cy: 800, rx: 95, ry: 52, rot: -12 },
    { cx: 610, cy: 800, rx: 95, ry: 52, rot: 12 },
  ]
  const spots = [
    { x: 485, y: 235, s: 30 },
    { x: 290, y: 375, s: 26 },
    { x: 715, y: 410, s: 32 },
    { x: 355, y: 615, s: 24 },
    { x: 640, y: 585, s: 28 },
  ]
  let body = `<path d="M500 980 C 505 700 498 400 500 110" stroke="#3b6b24" stroke-width="14" fill="none"/>`
  for (const l of leaflets) {
    body += `<ellipse cx="${l.cx}" cy="${l.cy}" rx="${l.rx}" ry="${l.ry}" transform="rotate(${l.rot} ${l.cx} ${l.cy})" fill="url(#leaf)" stroke="#24561f" stroke-width="5"/>`
  }
  for (const s of spots) {
    // Yellow halo, brown lesion, concentric target rings
    body += `<circle cx="${s.x}" cy="${s.y}" r="${s.s + 18}" fill="#e3d34a" opacity="0.7"/>`
    body += `<circle cx="${s.x}" cy="${s.y}" r="${s.s}" fill="#5b3a1e"/>`
    body += `<circle cx="${s.x}" cy="${s.y}" r="${r(s.s * 0.72)}" fill="none" stroke="#9a6a35" stroke-width="3"/>`
    body += `<circle cx="${s.x}" cy="${s.y}" r="${r(s.s * 0.42)}" fill="none" stroke="#9a6a35" stroke-width="3"/>`
    body += `<circle cx="${s.x}" cy="${s.y}" r="${r(s.s * 0.15)}" fill="#3a2410"/>`
  }
  const lesions: Lesion[] = spots.map((s) => ({
    box_2d: boxAround(s.x, s.y, s.s + 18, s.s + 18, 4),
    label: 'Target-ring spot',
  }))
  return { svg: svgWrap(body, '#584835', '#282017'), lesions }
}

/* ------------------------------------------------------------------ */
/* Cures (generic active ingredients, no brands). Indicative, Dec 2026 */
/* ------------------------------------------------------------------ */

const PPE_SPRAY = 'Gloves, face mask, long sleeves, boots. Do not eat, drink or smoke while spraying.'
const DISPOSAL =
  'Triple-rinse the empty container into the knapsack, puncture it, and never reuse it for food or water. Return to the agro-dealer or bury far from wells.'

/** Build the dosing steps (3–6) shown under each tab. */
export function treatmentFromCure(c: CureSpec): Treatment {
  const steps = [
    ...c.firstSteps,
    `Mix ${c.dosePer15L} ${c.doseUnit} in one 15 L knapsack of clean water.`,
    `Spray ${c.timeOfDay}.${c.repeatDays ? ` Repeat after ${c.repeatDays} days if pests remain.` : ''}`,
    `PPE: ${c.ppe}`,
    c.phiDays !== null ? `Wait ${c.phiDays} days after spraying before harvest.` : 'No harvest wait needed.',
    DISPOSAL,
  ].slice(0, 6)
  return {
    product: c.product,
    active_ingredient: c.active_ingredient,
    registration_note: c.registration_note,
    price_min: c.priceMin,
    price_max: c.priceMax,
    unit: c.packLabel,
    dose_per_15l: `${c.dosePer15L} ${c.doseUnit}`,
    steps,
  }
}

const MAIZE_CURES: Sample['cures'] = {
  organic: {
    product: 'Neem seed oil (azadirachtin)',
    active_ingredient: 'azadirachtin (neem)',
    registration_note: 'Botanical; low toxicity. Buy sealed packs from an agro-dealer.',
    dosePer15L: 50,
    doseUnit: 'ml',
    packSize: 1000,
    packLabel: '1 L bottle',
    priceMin: 6500,
    priceMax: 8500,
    timeOfDay: 'early morning or late afternoon, into the funnel (whorl) of each plant',
    repeatDays: 5,
    ppe: 'Gloves and long sleeves.',
    phiDays: null,
    disposal: DISPOSAL,
    firstSteps: [],
  },
  chemical: {
    product: 'Emamectin benzoate 1.9% EC',
    active_ingredient: 'emamectin benzoate',
    registration_note: 'Choose a NAFDAC-registered product; check the NAFDAC number on the label.',
    dosePer15L: 20,
    doseUnit: 'ml',
    packSize: 250,
    packLabel: '250 ml bottle',
    priceMin: 4500,
    priceMax: 6000,
    timeOfDay: 'early morning or late afternoon, into the funnel (whorl) of each plant',
    repeatDays: 7,
    ppe: PPE_SPRAY,
    phiDays: 14,
    disposal: DISPOSAL,
    firstSteps: [],
  },
}

const CASSAVA_CURES: Sample['cures'] = {
  organic: {
    product: 'Neem seed oil (azadirachtin), for whitefly',
    active_ingredient: 'azadirachtin (neem)',
    registration_note: 'Botanical; controls whitefly only. It does not cure the virus.',
    dosePer15L: 50,
    doseUnit: 'ml',
    packSize: 1000,
    packLabel: '1 L bottle',
    priceMin: 6500,
    priceMax: 8500,
    timeOfDay: 'early morning, under the leaves where whiteflies sit',
    repeatDays: 7,
    ppe: 'Gloves and long sleeves.',
    phiDays: null,
    disposal: DISPOSAL,
    firstSteps: [
      'Pull out and burn plants with mosaic symptoms.',
      'Replant clean stems of a mosaic-resistant variety (ask the ADP for certified stems).',
    ],
  },
  chemical: {
    product: 'Imidacloprid 200 SL, for whitefly',
    active_ingredient: 'imidacloprid',
    registration_note: 'Choose a NAFDAC-registered product. Controls whitefly only; it does not cure the virus.',
    dosePer15L: 10,
    doseUnit: 'ml',
    packSize: 100,
    packLabel: '100 ml bottle',
    priceMin: 2500,
    priceMax: 3500,
    timeOfDay: 'early morning, under the leaves where whiteflies sit',
    repeatDays: 14,
    ppe: PPE_SPRAY,
    phiDays: 21,
    disposal: DISPOSAL,
    firstSteps: ['Pull out and burn plants with mosaic symptoms first.'],
  },
}

const TOMATO_CURES: Sample['cures'] = {
  organic: {
    product: 'Copper hydroxide (organic-approved fungicide)',
    active_ingredient: 'copper hydroxide',
    registration_note: 'Allowed in organic farming. Buy sealed packs from an agro-dealer.',
    dosePer15L: 30,
    doseUnit: 'g',
    packSize: 500,
    packLabel: '500 g pack',
    priceMin: 5000,
    priceMax: 7000,
    timeOfDay: 'early morning when leaves are dry, covering both sides of the leaves',
    repeatDays: 7,
    ppe: 'Gloves, face mask and long sleeves.',
    phiDays: 3,
    disposal: DISPOSAL,
    firstSteps: ['Remove spotted lower leaves and burn them; mulch the soil to stop splash.'],
  },
  chemical: {
    product: 'Mancozeb 80% WP',
    active_ingredient: 'mancozeb',
    registration_note: 'Choose a NAFDAC-registered product; check the NAFDAC number on the label.',
    dosePer15L: 40,
    doseUnit: 'g',
    packSize: 1000,
    packLabel: '1 kg pack',
    priceMin: 4000,
    priceMax: 5500,
    timeOfDay: 'early morning when leaves are dry, covering both sides of the leaves',
    repeatDays: 7,
    ppe: PPE_SPRAY,
    phiDays: 7,
    disposal: DISPOSAL,
    firstSteps: ['Remove spotted lower leaves and burn them.'],
  },
}

/* ------------------------------------------------------------------ */
/* The samples                                                          */
/* ------------------------------------------------------------------ */

const m = maize()
const c = cassava()
const t = tomato()

export const SAMPLES: Sample[] = [
  {
    id: 'maize-faw',
    label: 'Maize – Fall Armyworm',
    crop: 'Maize',
    svg: m.svg,
    isVirus: false,
    lessonTitle: 'Spot Fall Armyworm early',
    cures: MAIZE_CURES,
    preset: {
      healthy: false,
      disease: 'Fall Armyworm',
      pathogen: 'Spodoptera frugiperda',
      confidence: 91,
      severity: 'Critical',
      symptoms: [
        'Ragged holes in the leaves',
        'Pale "windowpane" patches where young larvae scraped the leaf',
        'Sawdust-like droppings (frass) in the funnel',
        'A caterpillar with an upside-down Y on its head',
      ],
      leaf_area_pct: 32,
      lesions: m.lesions,
      yield_loss_pct: 45,
      organic: treatmentFromCure(MAIZE_CURES.organic),
      chemical: treatmentFromCure(MAIZE_CURES.chemical),
      spray_cost_per_acre_naira: 8250,
      messages: {
        en: 'Fall Armyworm is eating your maize. Spray in the safe window, into the funnel of each plant. Wear gloves and a mask.',
        pcm: 'Armyworm dey chop your maize. Spray am for the safe time, inside the funnel of each plant. Wear glove and mask.',
        yo: 'Kòkòrò Armyworm ń jẹ àgbàdo rẹ. Fọ́n oògùn ní àkókò tí ó dára, sínú ọ̀fun igi àgbàdo kọ̀ọ̀kan. Wọ ìbọ̀wọ́ àti ìbòmú.',
        ha: 'Tsutsar Armyworm tana cin masararka. Ka fesa a lokacin da ya dace, cikin toho na kowace shuka. Saka safar hannu da takunkumi.',
      },
    },
  },
  {
    id: 'cassava-mosaic',
    label: 'Cassava – Mosaic',
    crop: 'Cassava',
    svg: c.svg,
    isVirus: true,
    lessonTitle: 'Spot Cassava Mosaic early',
    cures: CASSAVA_CURES,
    preset: {
      healthy: false,
      disease: 'Cassava Mosaic Disease',
      pathogen: 'Cassava mosaic begomoviruses (spread by whitefly, Bemisia tabaci)',
      confidence: 87,
      severity: 'Moderate',
      symptoms: [
        'Yellow and green mottled patches on the leaflets',
        'Twisted, narrow or curled leaflets',
        'Tiny white flies under the leaves',
        'Stunted plants with small tubers',
      ],
      leaf_area_pct: 45,
      lesions: c.lesions,
      yield_loss_pct: 35,
      organic: treatmentFromCure(CASSAVA_CURES.organic),
      chemical: treatmentFromCure(CASSAVA_CURES.chemical),
      spray_cost_per_acre_naira: 6000,
      messages: {
        en: 'Cassava Mosaic virus. No spray cures it. Pull out and burn sick plants, replant clean resistant stems, and control whiteflies.',
        pcm: 'Na Cassava Mosaic virus. No spray fit cure am. Pull the sick ones comot, plant clean stem wey fit resist am, and control whitefly.',
        yo: 'Àrùn Mosaic ẹ̀gẹ́ ni. Kò sí oògùn fífọ́n tí ó lè wò ó sàn. Fa àwọn igi tó ń ṣàìsàn tu, kí o sì gbin igi ẹ̀gẹ́ tó mọ́ tó sì lè dènà àrùn náà.',
        ha: 'Cutar Mosaic ta rogo ce. Babu maganin feshi da zai warkar da ita. Cire shukokin da suka kamu, ka sake shuka sababbin iri masu jure cutar.',
      },
    },
  },
  {
    id: 'tomato-blight',
    label: 'Tomato – Early Blight',
    crop: 'Tomato',
    svg: t.svg,
    isVirus: false,
    lessonTitle: 'Spot Early Blight early',
    cures: TOMATO_CURES,
    preset: {
      healthy: false,
      disease: 'Early Blight',
      pathogen: 'Alternaria solani',
      confidence: 84,
      severity: 'Moderate',
      symptoms: [
        'Brown spots with rings like a target',
        'Yellow halo around each spot',
        'Starts on the older, lower leaves',
        'Spotted leaves turn yellow and drop',
      ],
      leaf_area_pct: 18,
      lesions: t.lesions,
      yield_loss_pct: 25,
      organic: treatmentFromCure(TOMATO_CURES.organic),
      chemical: treatmentFromCure(TOMATO_CURES.chemical),
      spray_cost_per_acre_naira: 7500,
      messages: {
        en: 'Early blight on tomato. Remove spotted lower leaves, spray in the safe window, and repeat after 7 days.',
        pcm: 'Na Early Blight for tomato. Comot the leaf wey get spot for down, spray for the safe time, repeat after 7 days.',
        yo: 'Àrùn Early Blight ló mú tòmátì rẹ. Já àwọn ewé ìsàlẹ̀ tó ní àbàwọ́n kúrò, fọ́n oògùn ní àkókò tí ó dára, kí o tún un ṣe lẹ́yìn ọjọ́ méje.',
        ha: 'Cutar Early Blight ce a tumatir. Cire ganyen kasa masu tabo, ka fesa a lokacin da ya dace, ka maimaita bayan kwana bakwai.',
      },
    },
  },
]

export function sampleById(id: SampleId | null | undefined): Sample | undefined {
  return SAMPLES.find((s) => s.id === id)
}

/** Message shown on the Chemical tab for viruses. */
export const VIRUS_NOTE =
  'No spray cures this virus. Remove infected plants and replant clean, resistant stems. The chemical only controls the whitefly that spreads it.'
