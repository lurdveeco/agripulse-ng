/**
 * Two offline SAMPLE product labels for the fake-chemical guard demo:
 * one good, one expired. Generic product text, no real brands, made-up numbers.
 * The fields are what Gemini Vision would read off the photo.
 */
import type { LabelFields } from '../lib/labelCheck'
import { svgToDataUrl } from './samples'

export interface SampleLabel {
  id: 'good' | 'expired'
  title: string
  imageUrl: string
  fields: LabelFields
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function labelSvg(f: LabelFields, accent: string): string {
  const lines: [string, string][] = [
    ['ACTIVE', `${f.activeIngredient ?? ''} ${f.concentration ?? ''}`.trim()],
    ['NAFDAC NO', f.nafdacNumber ?? '—'],
    ['BATCH', f.batch ?? '—'],
    ['MFD', f.manufactureDate ?? '—'],
    ['EXP', f.expiryDate ?? '—'],
  ]
  const rows = lines
    .map(([k, v], i) => `<text x="150" y="${330 + i * 46}" font-size="22" fill="#cbd5c0" font-family="monospace">${k}</text><text x="310" y="${330 + i * 46}" font-size="22" fill="#fff" font-family="monospace" font-weight="700">${esc(v)}</text>`)
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 640">
<rect width="800" height="640" fill="#1b2a22"/>
<rect x="300" y="20" width="200" height="70" rx="14" fill="#2f3b34"/>
<rect x="110" y="80" width="580" height="540" rx="60" fill="#e9efe6"/>
<rect x="130" y="130" width="540" height="460" rx="24" fill="#123524"/>
<rect x="130" y="130" width="540" height="90" rx="24" fill="${accent}"/>
<text x="400" y="190" text-anchor="middle" font-size="36" font-weight="800" fill="#0b1410" font-family="sans-serif">${esc(f.productName ?? '')}</text>
<text x="400" y="262" text-anchor="middle" font-size="20" fill="#9fe3c3" font-family="sans-serif">SAMPLE LABEL · FOR DEMO ONLY</text>
${rows}
<rect x="560" y="520" width="90" height="50" rx="8" fill="#c0c7bd"/><text x="605" y="552" text-anchor="middle" font-size="14" fill="#333" font-family="monospace">SCRATCH</text>
</svg>`
}

/** Build the two sample labels for the recommended active ingredient. */
export function sampleLabels(active: string, concentration: string): SampleLabel[] {
  const name = active.replace(/\s*\(.*\)/, '').replace(/\b\w/g, (c) => c.toUpperCase())
  const good: LabelFields = {
    productName: `${name} ${concentration}`.trim(),
    activeIngredient: name,
    concentration,
    nafdacNumber: 'A5-1234 (sample)',
    batch: 'SMP2611',
    manufactureDate: '11/2026',
    expiryDate: '10/2028',
  }
  const expired: LabelFields = {
    ...good,
    nafdacNumber: '',
    batch: 'SMP2306',
    manufactureDate: '06/2023',
    expiryDate: '05/2025',
  }
  return [
    { id: 'good', title: 'Sample label: good', imageUrl: svgToDataUrl(labelSvg(good, '#10b981')), fields: good },
    { id: 'expired', title: 'Sample label: expired', imageUrl: svgToDataUrl(labelSvg(expired, '#f59e0b')), fields: expired },
  ]
}

/** Concentration text from a product name, e.g. "Mancozeb 80% WP" → "80% WP". */
export function concentrationFrom(product: string): string {
  const m = product.match(/\d+(?:\.\d+)?\s*(?:%|g\/l|SL|EC|WP)[^,(]*/i)
  return m ? m[0].trim() : ''
}
