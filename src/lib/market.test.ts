import { describe, expect, it } from 'vitest'
import { bestMarket, compareMarkets, extraProfit, netPerBag, type Hub } from './market'
import { countNearbyRecent, distanceKm, nearest } from './geo'

const mandate: Hub = { id: 'mandate', name: 'Mandate Market, Ilorin', pricePerBag: 71500, transportPerBag: 2000 }
const bodija: Hub = { id: 'bodija', name: 'Bodija, Ibadan', pricePerBag: 74000, transportPerBag: 6500 }
const mile12: Hub = { id: 'mile12', name: 'Mile 12, Lagos', pricePerBag: 78000, transportPerBag: 9000 }

describe('market profit formula', () => {
  it('(71500 − 60000 − 2000) × 20 = 190000', () => {
    expect(extraProfit(60000, mandate, 20)).toBe(190000)
  })

  it('net per bag subtracts transport', () => {
    expect(netPerBag(bodija)).toBe(67500)
  })

  it('uses whole bags and treats invalid counts as 0', () => {
    expect(extraProfit(60000, mandate, 20.7)).toBe(190000)
    expect(extraProfit(60000, mandate, -3)).toBe(0)
  })

  it('shows losses as negative gain', () => {
    const rows = compareMarkets(70000, [bodija], 10)
    expect(rows[0].gainPerBag).toBe(-2500)
    expect(rows[0].extraProfit).toBe(-25000)
  })
})

describe('bestMarket', () => {
  it('picks the highest price after transport, not the highest sticker price', () => {
    const best = bestMarket(60000, [mandate, bodija, mile12], 20)
    // Mandate 69,500 · Bodija 67,500 · Mile 12 69,000 net
    expect(best.hub?.id).toBe('mandate')
    expect(best.extraProfit).toBe(190000)
    expect(best.rows).toHaveLength(3)
  })

  it('recommends the farmgate when no hub pays more', () => {
    const best = bestMarket(72000, [mandate, bodija], 20)
    expect(best.hub).toBeNull()
    expect(best.extraProfit).toBe(0)
  })
})

describe('geo helpers', () => {
  const ilorin = { lat: 8.4966, lon: 4.5421 }
  const offa = { lat: 8.1491, lon: 4.7207 }
  const ibadan = { lat: 7.3775, lon: 3.947 }

  it('measures Ilorin to Offa at about 43 km', () => {
    expect(distanceKm(ilorin, offa)).toBeGreaterThan(40)
    expect(distanceKm(ilorin, offa)).toBeLessThan(46)
  })

  it('finds the nearest place', () => {
    const hubs = [
      { id: 'owode', ...offa },
      { id: 'bodija', ...ibadan },
    ]
    expect(nearest({ lat: 8.3, lon: 4.65 }, hubs)?.id).toBe('owode')
    expect(nearest(ilorin, [])).toBeNull()
  })

  it('counts recent reports within a radius', () => {
    const now = Date.UTC(2026, 11, 18)
    const day = 86_400_000
    const reports = [
      { ...ilorin, createdAtMs: now - day }, // near, recent
      { ...offa, createdAtMs: now - 2 * day }, // 43 km away
      { lat: 8.52, lon: 4.56, createdAtMs: now - 10 * day }, // near, too old
      { lat: 8.45, lon: 4.6, createdAtMs: now - 3 * day }, // near, recent
    ]
    expect(countNearbyRecent(ilorin, reports, 30, now - 7 * day)).toBe(2)
  })
})
