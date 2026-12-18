/**
 * Dose and quantity scaling by farm size. Pure.
 *
 * Unit sizes: 1 hectare = 2.47105 acres; 1 plot = 50 ft × 100 ft = 464.5 m²
 * (the common Nigerian plot) = 0.11478 acres.
 */

export type FarmUnit = 'plots' | 'acres' | 'hectares'

export const ACRES_PER_UNIT: Record<FarmUnit, number> = {
  acres: 1,
  hectares: 2.47105,
  plots: 0.11478,
}

export const KNAPSACK_LITRES = 15
/** Typical knapsack spray volume for field crops. */
export const DEFAULT_WATER_L_PER_HA = 200
/** Upper bound to stop typos (e.g. 1000 hectares) from producing absurd orders. */
export const MAX_FARM_HECTARES = 500

export function toAcres(size: number, unit: FarmUnit): number {
  if (!Number.isFinite(size) || size <= 0) return 0
  return size * ACRES_PER_UNIT[unit]
}

export function toHectares(size: number, unit: FarmUnit): number {
  return toAcres(size, unit) / ACRES_PER_UNIT.hectares
}

export interface DoseInput {
  farmSize: number
  unit: FarmUnit
  /** Product per 15 L knapsack, in the pack's unit (ml or g) */
  dosePer15L: number
  /** Pack size in the same unit (ml or g) */
  packSize: number
  priceMinPerPack: number
  priceMaxPerPack: number
  waterLPerHa?: number
}

export interface DosePlan {
  acres: number
  hectares: number
  /** Whole 15 L knapsack loads for the farm (rounded up) */
  knapsacks: number
  /** Total product needed (ml or g) */
  productAmount: number
  /** Whole packs to buy (rounded up) */
  packs: number
  costMin: number
  costMax: number
  /** True if the farm size was capped at MAX_FARM_HECTARES */
  capped: boolean
}

export function planDose(input: DoseInput): DosePlan {
  let hectares = toHectares(input.farmSize, input.unit)
  const capped = hectares > MAX_FARM_HECTARES
  if (capped) hectares = MAX_FARM_HECTARES
  const water = input.waterLPerHa && input.waterLPerHa > 0 ? input.waterLPerHa : DEFAULT_WATER_L_PER_HA
  const knapsacks = hectares > 0 ? Math.ceil((hectares * water) / KNAPSACK_LITRES) : 0
  const dose = Math.max(0, input.dosePer15L || 0)
  const productAmount = knapsacks * dose
  const packs = input.packSize > 0 && productAmount > 0 ? Math.ceil(productAmount / input.packSize) : 0
  const lo = Math.max(0, Math.min(input.priceMinPerPack, input.priceMaxPerPack))
  const hi = Math.max(0, Math.max(input.priceMinPerPack, input.priceMaxPerPack))
  return {
    acres: hectares * ACRES_PER_UNIT.hectares,
    hectares,
    knapsacks,
    productAmount,
    packs,
    costMin: packs * lo,
    costMax: packs * hi,
    capped,
  }
}
