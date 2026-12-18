/**
 * F2 lesion boxes: convert a Gemini box_2d [ymin, xmin, ymax, xmax]
 * (normalised 0–1000) into pixel CSS for the image as displayed. Pure.
 */

export interface PixelBox {
  left: number
  top: number
  width: number
  height: number
}

export function scaleBox(
  box: readonly [number, number, number, number],
  displayWidth: number,
  displayHeight: number,
): PixelBox {
  const c = (v: number) => (Number.isFinite(v) ? Math.min(1000, Math.max(0, v)) : 0)
  const [a, b, d, e] = box.map(c)
  const ymin = Math.min(a, d)
  const ymax = Math.max(a, d)
  const xmin = Math.min(b, e)
  const xmax = Math.max(b, e)
  const w = Math.max(0, displayWidth)
  const h = Math.max(0, displayHeight)
  return {
    left: (xmin / 1000) * w,
    top: (ymin / 1000) * h,
    width: ((xmax - xmin) / 1000) * w,
    height: ((ymax - ymin) / 1000) * h,
  }
}
