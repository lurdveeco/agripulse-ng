import { describe, expect, it } from 'vitest'
import { scaleBox } from './scaleBox'

describe('scaleBox (F2)', () => {
  it('maps [ymin, xmin, ymax, xmax] 0–1000 to pixels', () => {
    expect(scaleBox([100, 200, 500, 600], 400, 300)).toEqual({ left: 80, top: 30, width: 160, height: 120 })
  })

  it('rescales when the displayed size changes', () => {
    const small = scaleBox([0, 0, 500, 500], 200, 200)
    const big = scaleBox([0, 0, 500, 500], 800, 600)
    expect(small.width).toBe(100)
    expect(big.width).toBe(400)
    expect(big.height).toBe(300)
  })

  it('clamps out-of-range values and fixes reversed corners', () => {
    expect(scaleBox([1200, -50, 800, 500], 1000, 1000)).toEqual({ left: 0, top: 800, width: 500, height: 200 })
  })

  it('a zero-size image gives a zero box', () => {
    expect(scaleBox([100, 100, 200, 200], 0, 0)).toEqual({ left: 0, top: 0, width: 0, height: 0 })
  })
})
