/**
 * Order invoice for the agro-input hub, scaled to the farm. Pure.
 * Unit prices use the middle of the indicative range, rounded to ₦50.
 */
import { formatNaira } from './format'

export interface InvoiceLine {
  item: string
  qty: number
  unit: string
  unitPrice: number
  total: number
}

export interface Invoice {
  number: string
  date: string
  hub: string
  farm: string
  lines: InvoiceLine[]
  total: number
}

export interface InvoiceInput {
  hub: string
  farm: string
  /** "YYYY-MM-DD" */
  date: string
  /** Short unique suffix, e.g. from the clock */
  suffix: string
  acres: number
  chemical?: { name: string; packs: number; packUnit: string; priceMin: number; priceMax: number } | null
  organic?: { name: string; packs: number; packUnit: string; priceMin: number; priceMax: number } | null
}

/** PPE set (gloves, mask, goggles): ₦4,500, one per 5 acres. Measuring set: ₦1,500. Sample prices. */
export const PPE_SET_PRICE = 4500
export const MEASURING_SET_PRICE = 1500

const mid = (a: number, b: number) => Math.round((a + b) / 2 / 50) * 50

export function buildInvoice(i: InvoiceInput): Invoice {
  const lines: InvoiceLine[] = []
  for (const c of [i.chemical, i.organic]) {
    if (c && c.packs > 0) {
      const unitPrice = mid(c.priceMin, c.priceMax)
      lines.push({ item: c.name, qty: c.packs, unit: c.packUnit, unitPrice, total: unitPrice * c.packs })
    }
  }
  const ppe = Math.max(1, Math.ceil(Math.max(0, i.acres) / 5))
  lines.push({ item: 'PPE set (gloves, mask, goggles)', qty: ppe, unit: 'set', unitPrice: PPE_SET_PRICE, total: PPE_SET_PRICE * ppe })
  lines.push({ item: 'Measuring cup and syringe set', qty: 1, unit: 'set', unitPrice: MEASURING_SET_PRICE, total: MEASURING_SET_PRICE })
  return {
    number: `AP-INV-${i.date.replace(/-/g, '')}-${i.suffix.toUpperCase()}`,
    date: i.date,
    hub: i.hub,
    farm: i.farm,
    lines,
    total: lines.reduce((s, l) => s + l.total, 0),
  }
}

export function invoiceToText(inv: Invoice): string {
  return [
    `AgriPulse NG order (sample)`,
    `Invoice ${inv.number} · ${inv.date}`,
    `To: ${inv.hub}`,
    `Farm: ${inv.farm}`,
    ...inv.lines.map((l) => `- ${l.qty} × ${l.item} (${l.unit}) @ ${formatNaira(l.unitPrice)} = ${formatNaira(l.total)}`),
    `Total: ${formatNaira(inv.total)} (indicative, Dec 2026)`,
  ].join('\n')
}

/** WhatsApp share link (no phone number: the farmer picks the contact). */
export function whatsappLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`
}
