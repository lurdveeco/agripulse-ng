/**
 * Simple map geometry for the outbreak radar. Pure.
 * LGA shapes are approximate: a Voronoi split of a simplified Kwara outline
 * around each LGA headquarters ("simple polygons are fine" for the prototype).
 */

export type LonLat = [number, number]
export type XY = [number, number]

/** Simplified Kwara State outline (lon, lat), clockwise from the Benin border. Approximate. */
export const KWARA_OUTLINE: LonLat[] = [
  [2.75, 9.05], [2.85, 9.75], [3.3, 10.15], [3.9, 10.1], [4.3, 9.6], [4.6, 9.25], [5.0, 9.1],
  [5.5, 8.95], [6.0, 8.75], [5.9, 8.45], [5.4, 8.25], [5.3, 8.0], [5.0, 7.85], [4.6, 7.9],
  [4.3, 8.1], [4.1, 8.25], [3.85, 8.4], [3.6, 8.6], [3.25, 8.75],
]

/** Simplified Nigeria outline (lon, lat) for the inset. Approximate. */
export const NIGERIA_OUTLINE: LonLat[] = [
  [2.69, 6.37], [2.73, 8.0], [2.7, 9.0], [2.8, 9.8], [3.2, 10.3], [3.6, 10.4], [3.6, 11.7], [3.9, 13.4], [4.6, 13.7],
  [6.1, 13.6], [6.9, 13.0], [8.1, 13.3], [9.6, 12.8], [10.6, 13.3], [12.3, 13.1], [13.6, 13.7],
  [14.2, 12.4], [14.6, 11.6], [13.7, 10.0], [13.2, 8.9], [12.4, 8.4], [11.8, 7.1], [11.1, 6.5],
  [10.2, 7.0], [9.6, 6.5], [8.8, 5.0], [8.5, 4.5], [7.1, 4.4], [5.9, 4.3], [5.0, 5.6], [4.4, 6.3], [3.4, 6.4],
]

export interface Projection {
  project: (p: LonLat) => XY
  width: number
  height: number
}

/** Equirectangular projection fitted into `width`, keeping the aspect (x scaled by cos(lat)). */
export function fitProjection(points: LonLat[], width: number, pad = 0): Projection {
  const lons = points.map((p) => p[0])
  const lats = points.map((p) => p[1])
  const minLon = Math.min(...lons)
  const maxLon = Math.max(...lons)
  const minLat = Math.min(...lats)
  const maxLat = Math.max(...lats)
  const k = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180)
  const spanX = (maxLon - minLon) * k || 1
  const spanY = maxLat - minLat || 1
  const scale = (width - pad * 2) / spanX
  const height = spanY * scale + pad * 2
  return {
    width,
    height,
    project: ([lon, lat]) => [pad + (lon - minLon) * k * scale, pad + (maxLat - lat) * scale],
  }
}

/** Keep the part of `poly` on the side of the line a→b where `inside(p)` is true (Sutherland–Hodgman). */
function clip(poly: LonLat[], side: (p: LonLat) => number): LonLat[] {
  const out: LonLat[] = []
  for (let i = 0; i < poly.length; i++) {
    const cur = poly[i]
    const prev = poly[(i + poly.length - 1) % poly.length]
    const sc = side(cur)
    const sp = side(prev)
    if (sc >= 0) {
      if (sp < 0) out.push(intersect(prev, cur, sp, sc))
      out.push(cur)
    } else if (sp >= 0) {
      out.push(intersect(prev, cur, sp, sc))
    }
  }
  return out
}

function intersect(a: LonLat, b: LonLat, sa: number, sb: number): LonLat {
  const t = sa / (sa - sb)
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
}

/**
 * Voronoi cell of each site inside `outline`: the points closer to that site than to any other.
 * Uses a cos(lat)-scaled distance so cells match the map projection.
 */
export function voronoiCells(sites: LonLat[], outline: LonLat[]): LonLat[][] {
  const k = Math.cos(((outline.reduce((s, p) => s + p[1], 0) / outline.length) * Math.PI) / 180)
  return sites.map((s, i) => {
    let cell = outline.slice()
    for (let j = 0; j < sites.length && cell.length; j++) {
      if (j === i) continue
      const o = sites[j]
      // side > 0 when p is closer to s than to o
      const side = (p: LonLat) => {
        const ds = ((p[0] - s[0]) * k) ** 2 + (p[1] - s[1]) ** 2
        const dO = ((p[0] - o[0]) * k) ** 2 + (p[1] - o[1]) ** 2
        return dO - ds
      }
      cell = clip(cell, side)
    }
    return cell
  })
}

export function pointInPolygon([x, y]: LonLat, poly: LonLat[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

export function polygonArea(poly: LonLat[]): number {
  let a = 0
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i]
    const [x2, y2] = poly[(i + 1) % poly.length]
    a += x1 * y2 - x2 * y1
  }
  return Math.abs(a) / 2
}

export function centroid(poly: LonLat[]): LonLat {
  const n = poly.length || 1
  return [poly.reduce((s, p) => s + p[0], 0) / n, poly.reduce((s, p) => s + p[1], 0) / n]
}

export function toPath(poly: LonLat[], project: (p: LonLat) => XY): string {
  return poly.length ? `M${poly.map((p) => project(p).map((v) => v.toFixed(1)).join(',')).join('L')}Z` : ''
}

/** Small deterministic offset so several reports in one LGA don't sit on one pixel. */
export function jitter(id: string, radiusDeg = 0.06): LonLat {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  const a = ((h >>> 0) % 360) * (Math.PI / 180)
  const r = (((h >>> 9) % 1000) / 1000) * radiusDeg
  return [Math.cos(a) * r, Math.sin(a) * r]
}
