/** Pure formatting helpers. No React, no network. */

/** Format a Naira amount as ₦12,345 (rounded to whole Naira). */
export function formatNaira(amount: number): string {
  if (!Number.isFinite(amount)) return '₦0'
  const rounded = Math.round(amount)
  const sign = rounded < 0 ? '−' : ''
  return `${sign}₦${Math.abs(rounded).toLocaleString('en-US')}`
}

/** Format a signed Naira gain, e.g. +₦190,000. */
export function formatNairaSigned(amount: number): string {
  const s = formatNaira(amount)
  return amount > 0 ? `+${s}` : s
}

/** Every price shown in the app carries this label. */
export const PRICE_LABEL = 'indicative, Dec 2026'
