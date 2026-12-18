/**
 * Market comparison per 100 kg bag. Pure.
 * Extra profit = (hub price − farmgate price − transport per bag) × bags.
 */

export interface Hub {
  id: string
  name: string
  pricePerBag: number
  transportPerBag: number
}

export interface MarketRow {
  hub: Hub
  /** Hub price minus transport */
  netPerBag: number
  /** Gain per bag over selling at the farmgate (can be negative) */
  gainPerBag: number
  /** Gain × bags (can be negative) */
  extraProfit: number
}

export interface BestMarket {
  /** null means: sell at the farmgate, no hub beats it */
  hub: Hub | null
  gainPerBag: number
  extraProfit: number
  rows: MarketRow[]
}

const wholeBags = (bags: number) => (Number.isFinite(bags) && bags > 0 ? Math.floor(bags) : 0)

export function netPerBag(hub: Hub): number {
  return hub.pricePerBag - hub.transportPerBag
}

export function extraProfit(farmgatePerBag: number, hub: Hub, bags: number): number {
  return (hub.pricePerBag - farmgatePerBag - hub.transportPerBag) * wholeBags(bags)
}

export function compareMarkets(farmgatePerBag: number, hubs: Hub[], bags: number): MarketRow[] {
  return hubs.map((hub) => ({
    hub,
    netPerBag: netPerBag(hub),
    gainPerBag: netPerBag(hub) - farmgatePerBag,
    extraProfit: extraProfit(farmgatePerBag, hub, bags),
  }))
}

/** The hub with the highest net price; farmgate if no hub pays more after transport. */
export function bestMarket(farmgatePerBag: number, hubs: Hub[], bags: number): BestMarket {
  const rows = compareMarkets(farmgatePerBag, hubs, bags)
  let best: MarketRow | null = null
  for (const r of rows) if (!best || r.gainPerBag > best.gainPerBag) best = r
  if (!best || best.gainPerBag <= 0) return { hub: null, gainPerBag: 0, extraProfit: 0, rows }
  return { hub: best.hub, gainPerBag: best.gainPerBag, extraProfit: best.extraProfit, rows }
}
