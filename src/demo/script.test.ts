import { describe, expect, it } from 'vitest'
import { DEMO_STEPS, demoTotalMs } from './script'

describe('Judge Demo script', () => {
  it('follows the spec order', () => {
    expect(DEMO_STEPS.map((s) => s.id)).toEqual([
      'sample', 'agent', 'lesions', 'rain', 'saved', 'label', 'market', 'yoruba', 'academy', 'radar',
    ])
  })

  it('runs in about 60 seconds', () => {
    const total = demoTotalMs()
    expect(total).toBeGreaterThanOrEqual(55_000)
    expect(total).toBeLessThanOrEqual(65_000)
  })

  it('gives every step a caption and enough time to read it', () => {
    for (const s of DEMO_STEPS) {
      expect(s.caption.length).toBeGreaterThan(10)
      expect(s.caption.length).toBeLessThanOrEqual(60)
      expect(s.ms).toBeGreaterThanOrEqual(3000)
      if (s.maxMs) expect(s.maxMs).toBeGreaterThan(s.ms)
    }
  })
})
