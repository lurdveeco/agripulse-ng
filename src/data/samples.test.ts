import { describe, expect, it } from 'vitest'
import { SAMPLES } from './samples'
import { validateDiagnosis } from '../lib/validateDiagnosis'

describe('sample leaves', () => {
  it('there are 3 samples with different diseases and crops', () => {
    expect(SAMPLES).toHaveLength(3)
    expect(new Set(SAMPLES.map((s) => s.preset.disease)).size).toBe(3)
    expect(new Set(SAMPLES.map((s) => s.crop)).size).toBe(3)
  })

  for (const s of SAMPLES) {
    it(`${s.label}: preset passes validateDiagnosis`, () => {
      const r = validateDiagnosis(s.preset, 'preset')
      expect(r.ok).toBe(true)
      expect(r.diagnosis.source).toBe('preset')
      expect(r.diagnosis.lesions.length).toBeGreaterThanOrEqual(3)
    })

    it(`${s.label}: lesion boxes are inside the 1000×1000 drawing and non-empty`, () => {
      for (const l of s.preset.lesions) {
        const [ymin, xmin, ymax, xmax] = l.box_2d
        expect(ymin).toBeGreaterThanOrEqual(0)
        expect(xmin).toBeGreaterThanOrEqual(0)
        expect(ymax).toBeLessThanOrEqual(1000)
        expect(xmax).toBeLessThanOrEqual(1000)
        expect(ymax - ymin).toBeGreaterThan(10)
        expect(xmax - xmin).toBeGreaterThan(10)
      }
    })

    it(`${s.label}: has all 4 languages and an SVG drawing`, () => {
      const m = s.preset.messages
      for (const lang of ['en', 'pcm', 'yo', 'ha'] as const) expect(m[lang].length).toBeGreaterThan(20)
      expect(s.svg.startsWith('<svg')).toBe(true)
    })
  }
})
