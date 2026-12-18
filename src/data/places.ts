/**
 * Places with coordinates (LGA headquarters, approximate). SAMPLE data.
 */

export interface Place {
  id: string
  name: string
  /** LGA headquarters town, for display */
  hq?: string
  state: 'Kwara' | 'Oyo' | 'Lagos' | 'Kano'
  lat: number
  lon: number
  /** Agro-input hub id for this place, if fixed by the spec */
  hubId?: HubId
}

export type HubId = 'mandate' | 'owode' | 'bodija' | 'mile12' | 'dawanau'

export const KWARA_LGAS: Place[] = [
  { id: 'asa', name: 'Asa', hq: 'Afon', state: 'Kwara', lat: 8.37, lon: 4.47 },
  { id: 'baruten', name: 'Baruten', hq: 'Kosubosu', state: 'Kwara', lat: 9.55, lon: 3.23 },
  { id: 'edu', name: 'Edu', hq: 'Lafiagi', state: 'Kwara', lat: 8.85, lon: 5.42 },
  { id: 'ekiti', name: 'Ekiti', hq: 'Araromi-Opin', state: 'Kwara', lat: 8.03, lon: 5.1 },
  { id: 'ifelodun', name: 'Ifelodun', hq: 'Share', state: 'Kwara', lat: 8.82, lon: 4.97 },
  { id: 'ilorin-east', name: 'Ilorin East', hq: 'Oke-Oyi', state: 'Kwara', lat: 8.58, lon: 4.72, hubId: 'mandate' },
  { id: 'ilorin-south', name: 'Ilorin South', hq: 'Fufu', state: 'Kwara', lat: 8.43, lon: 4.58, hubId: 'mandate' },
  { id: 'ilorin-west', name: 'Ilorin West', hq: 'Oja-Oba', state: 'Kwara', lat: 8.48, lon: 4.55, hubId: 'mandate' },
  { id: 'irepodun', name: 'Irepodun', hq: 'Omu-Aran', state: 'Kwara', lat: 8.14, lon: 5.1 },
  { id: 'isin', name: 'Isin', hq: 'Owu-Isin', state: 'Kwara', lat: 8.3, lon: 5.03 },
  { id: 'kaiama', name: 'Kaiama', hq: 'Kaiama', state: 'Kwara', lat: 9.62, lon: 3.95 },
  { id: 'moro', name: 'Moro', hq: 'Bode-Saadu', state: 'Kwara', lat: 8.93, lon: 4.78 },
  { id: 'offa', name: 'Offa', hq: 'Offa', state: 'Kwara', lat: 8.15, lon: 4.72, hubId: 'owode' },
  { id: 'oke-ero', name: 'Oke Ero', hq: 'Iloffa', state: 'Kwara', lat: 8.17, lon: 5.22 },
  { id: 'oyun', name: 'Oyun', hq: 'Ilemona', state: 'Kwara', lat: 8.05, lon: 4.63 },
  { id: 'pategi', name: 'Pategi', hq: 'Pategi', state: 'Kwara', lat: 8.73, lon: 5.75 },
]

export const OUTSIDE_KWARA: Place[] = [
  { id: 'ibadan', name: 'Ibadan', state: 'Oyo', lat: 7.38, lon: 3.95, hubId: 'bodija' },
  { id: 'mile12', name: 'Mile 12 Lagos', state: 'Lagos', lat: 6.6, lon: 3.39, hubId: 'mile12' },
  { id: 'kano', name: 'Kano', state: 'Kano', lat: 12.0, lon: 8.52, hubId: 'dawanau' },
]

export const ALL_PLACES: Place[] = [...KWARA_LGAS, ...OUTSIDE_KWARA]
export const DEFAULT_PLACE_ID = 'ilorin-west'

export function placeById(id: string): Place {
  return ALL_PLACES.find((p) => p.id === id) ?? ALL_PLACES.find((p) => p.id === DEFAULT_PLACE_ID)!
}

export interface HubPlace {
  id: HubId
  name: string
  city: string
  lat: number
  lon: number
}

/** Agro-input and selling hubs. Coordinates approximate. */
export const HUBS: HubPlace[] = [
  { id: 'mandate', name: 'Mandate Market Agro-Input Zone', city: 'Ilorin', lat: 8.49, lon: 4.56 },
  { id: 'owode', name: 'Owode Market', city: 'Offa', lat: 8.15, lon: 4.72 },
  { id: 'bodija', name: 'Bodija Market', city: 'Ibadan', lat: 7.42, lon: 3.92 },
  { id: 'mile12', name: 'Mile 12 Market', city: 'Lagos', lat: 6.6, lon: 3.39 },
  { id: 'dawanau', name: 'Dawanau Market', city: 'Kano', lat: 12.08, lon: 8.47 },
]

/** Selling hubs shown on the market bars (spec order). */
export const SELLING_HUB_IDS: HubId[] = ['mandate', 'bodija', 'mile12', 'dawanau']
