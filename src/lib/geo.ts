/** Geography helpers. Pure. */

export interface LatLon {
  lat: number
  lon: number
}

/** Great-circle distance in km (haversine). */
export function distanceKm(a: LatLon, b: LatLon): number {
  const R = 6371
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLon = rad(b.lon - a.lon)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** The item closest to `from`, or null for an empty list. */
export function nearest<T extends LatLon>(from: LatLon, items: T[]): T | null {
  let best: T | null = null
  let bestD = Infinity
  for (const it of items) {
    const d = distanceKm(from, it)
    if (d < bestD) {
      bestD = d
      best = it
    }
  }
  return best
}

/** Count items within `radiusKm` of `from` and newer than `sinceMs` (epoch ms). */
export function countNearbyRecent<T extends LatLon & { createdAtMs: number }>(
  from: LatLon,
  items: T[],
  radiusKm: number,
  sinceMs: number,
): number {
  return items.filter((it) => it.createdAtMs >= sinceMs && distanceKm(from, it) <= radiusKm).length
}
