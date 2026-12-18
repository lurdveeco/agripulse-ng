import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '../agent/time'

/** Animate a number from 0 to `value`. Jumps straight there with reduced motion. */
export function useCountUp(value: number, durationMs = 900): number {
  const [shown, setShown] = useState(0)
  const from = useRef(0)
  const reduced = prefersReducedMotion()
  useEffect(() => {
    if (reduced) return
    const start = performance.now()
    const begin = from.current
    let raf = 0
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs)
      const eased = 1 - Math.pow(1 - p, 3)
      setShown(Math.round(begin + (value - begin) * eased))
      if (p < 1) raf = requestAnimationFrame(tick)
      else from.current = value
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, durationMs, reduced])
  return reduced ? value : shown
}

/** Size of an element, updated on resize (for redrawing lesion boxes). */
export function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T | null>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return { ref, ...size }
}

/** The current time, refreshed every `everyMs` (for "5 min ago" labels and 7-day windows). */
export function useNow(everyMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), everyMs)
    return () => window.clearInterval(id)
  }, [everyMs])
  return now
}

/** F3: call `onTrigger` when the key is pressed `times` times within `windowMs` (ignored while typing). */
export function useTripleKey(key: string, onTrigger: () => void, times = 3, windowMs = 1200) {
  const cb = useRef(onTrigger)
  useEffect(() => {
    cb.current = onTrigger
  }, [onTrigger])
  useEffect(() => {
    let presses: number[] = []
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return
      if (e.key.toLowerCase() !== key || e.metaKey || e.ctrlKey || e.altKey) return
      const now = performance.now()
      presses = [...presses.filter((t) => now - t < windowMs), now]
      if (presses.length >= times) {
        presses = []
        cb.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [key, times, windowMs])
}
