/**
 * Wealth numbers for the KPI row. Pure, Naira in, Naira out.
 * Every result is computed from inputs; nothing is hard-coded.
 */

const safe = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0)

/**
 * ₦ saved by smart timing = product cost for the farm + labour.
 * That is the spray that would be washed off (and redone) if applied before rain.
 */
export function timingSaving(productCostNaira: number, labourCostNaira: number): number {
  return Math.round(safe(productCostNaira) + safe(labourCostNaira))
}

/** Labour for spraying: knapsack loads × rate per load. */
export function labourCost(knapsacks: number, ratePerKnapsackNaira: number): number {
  return Math.round(safe(knapsacks) * safe(ratePerKnapsackNaira))
}

/** Value of the crop on this farm: acres × bags per acre × price per bag. */
export function cropValue(acres: number, bagsPerAcre: number, pricePerBagNaira: number): number {
  return Math.round(safe(acres) * safe(bagsPerAcre) * safe(pricePerBagNaira))
}

/** "If untreated: about X% yield loss ≈ ₦Y on your farm". X is clamped to 0–100. */
export function costOfInaction(cropValueNaira: number, yieldLossPct: number): number {
  const pct = Math.min(100, safe(yieldLossPct))
  return Math.round((safe(cropValueNaira) * pct) / 100)
}

export interface ReturnOnSpend {
  spend: number
  protect: number
  /** protect ÷ spend, one decimal; null when spend is 0 */
  multiple: number | null
}

/** "Spend ₦X → protect ₦Y (Z× return)". */
export function returnOnSpend(spendNaira: number, protectNaira: number): ReturnOnSpend {
  const spend = Math.round(safe(spendNaira))
  const protect = Math.round(safe(protectNaira))
  return {
    spend,
    protect,
    multiple: spend > 0 ? Math.round((protect / spend) * 10) / 10 : null,
  }
}
