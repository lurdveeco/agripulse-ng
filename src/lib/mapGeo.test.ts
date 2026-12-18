import { describe, expect, it } from 'vitest'
import { KWARA_LGAS } from '../data/places'
import { fitProjection, jitter, KWARA_OUTLINE, NIGERIA_OUTLINE, pointInPolygon, polygonArea, toPath, voronoiCells, type LonLat } from './mapGeo'

const sites: LonLat[] = KWARA_LGAS.map((p) => [p.lon, p.lat])
const cells = voronoiCells(sites, KWARA_OUTLINE)

describe('Kwara LGA map geometry', () => {
  it('every LGA headquarters is inside the Kwara outline', () => {
    for (const p of KWARA_LGAS) expect(pointInPolygon([p.lon, p.lat], KWARA_OUTLINE), p.name).toBe(true)
  })

  it('makes 16 non-empty cells, each containing its own LGA headquarters', () => {
    expect(cells).toHaveLength(16)
    cells.forEach((c, i) => {
      expect(c.length, KWARA_LGAS[i].name).toBeGreaterThanOrEqual(3)
      expect(pointInPolygon(sites[i], c), KWARA_LGAS[i].name).toBe(true)
    })
  })

  it('cells tile the outline (areas add up)', () => {
    const total = cells.reduce((s, c) => s + polygonArea(c), 0)
    expect(total).toBeCloseTo(polygonArea(KWARA_OUTLINE), 6)
  })

  it('Kwara sits inside the Nigeria inset outline', () => {
    for (const p of KWARA_OUTLINE) expect(pointInPolygon(p, NIGERIA_OUTLINE)).toBe(true)
  })

  it('projection fits the width and flips latitude (north is up)', () => {
    const pr = fitProjection(KWARA_OUTLINE, 400, 10)
    const xs = KWARA_OUTLINE.map((p) => pr.project(p)[0])
    expect(Math.min(...xs)).toBeCloseTo(10)
    expect(Math.max(...xs)).toBeCloseTo(390)
    expect(pr.project([4.5, 10])[1]).toBeLessThan(pr.project([4.5, 8])[1])
    expect(toPath(cells[0], pr.project)).toMatch(/^M[\d.]+,[\d.]+L.*Z$/)
  })

  it('jitter is deterministic and small', () => {
    expect(jitter('abc')).toEqual(jitter('abc'))
    const [dx, dy] = jitter('sample-01')
    expect(Math.hypot(dx, dy)).toBeLessThanOrEqual(0.06)
  })
})
