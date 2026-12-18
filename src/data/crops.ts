/**
 * Crop economics. SAMPLE values, indicative, Dec 2026. Prices are per 100 kg bag.
 */
import type { HubId } from './places'

export const CROPS = ['Maize', 'Cassava', 'Yam', 'Rice', 'Tomato', 'Soybeans', 'Sorghum', 'Cowpea'] as const
export type Crop = (typeof CROPS)[number]

export interface CropEconomics {
  /** Farmgate price per 100 kg bag in Kwara, ₦ */
  farmgatePerBag: number
  /** Typical yield, 100 kg bags per acre */
  bagsPerAcre: number
}

export const CROP_ECONOMICS: Record<Crop, CropEconomics> = {
  Maize: { farmgatePerBag: 60000, bagsPerAcre: 12 },
  Cassava: { farmgatePerBag: 22000, bagsPerAcre: 30 },
  Yam: { farmgatePerBag: 55000, bagsPerAcre: 30 },
  Rice: { farmgatePerBag: 75000, bagsPerAcre: 10 },
  Tomato: { farmgatePerBag: 50000, bagsPerAcre: 25 },
  Soybeans: { farmgatePerBag: 85000, bagsPerAcre: 6 },
  Sorghum: { farmgatePerBag: 58000, bagsPerAcre: 8 },
  Cowpea: { farmgatePerBag: 110000, bagsPerAcre: 5 },
}

/** Hub price as a multiple of the Kwara farmgate price (maize: 71,500 at Mandate). */
export const HUB_PRICE_FACTOR: Record<HubId, number> = {
  mandate: 71500 / 60000,
  owode: 1.15,
  bodija: 74000 / 60000,
  mile12: 78000 / 60000,
  dawanau: 66000 / 60000,
}

/** Transport per 100 kg bag: ₦2,000 loading + ₦8 per km, rounded to ₦50. */
export function transportPerBag(km: number): number {
  return Math.round((2000 + 8 * Math.max(0, km)) / 50) * 50
}

/** Spraying labour per 15 L knapsack load, ₦ (sample). */
export const LABOUR_PER_KNAPSACK = 500

/** Default bags to sell for the market comparison. */
export const DEFAULT_BAGS_TO_SELL = 20
