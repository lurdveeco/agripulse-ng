import { useCallback, useEffect, useRef, useState } from 'react'
import { Pause, Play, RotateCcw, SkipForward, X } from 'lucide-react'
import { prefersReducedMotion } from '../agent/time'
import { stopSpeaking } from '../utils/speech'
import { PhoneQr } from '../components/PhoneQr'
import { DEMO_STEPS, demoTotalMs, type DemoCtx } from './script'

const TOTAL = demoTotalMs()
const SPOT = 'demo-spot'
const mmss = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function visible(el: Element): el is HTMLElement {
  return el instanceof HTMLElement && el.getClientRects().length > 0
}

function clearSpot() {
  document.querySelectorAll(`.${SPOT}`).forEach((el) => el.classList.remove(SPOT))
}

/** F6: the 60-second Judge Demo. A timed script that drives the real UI, with captions and Pause/Skip. */
export function JudgeDemo({ onClose }: { onClose: () => void }) {
  const [index, setIndex] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [paused, setPaused] = useState(false)
  const [done, setDone] = useState(false)
  const pausedRef = useRef(false)
  const elapsedRef = useRef(0)

  useEffect(() => {
    pausedRef.current = paused
  }, [paused])

  // Changing the step (or finishing) cancels the current step's remaining actions via the effect cleanup below.
  const next = useCallback(() => {
    elapsedRef.current = 0
    setElapsed(0)
    if (index >= DEMO_STEPS.length - 1) setDone(true)
    else setIndex(index + 1)
  }, [index])
  const nextRef = useRef(next)
  useEffect(() => {
    nextRef.current = next
  }, [next])

  // Run the current step's actions against the real page.
  useEffect(() => {
    if (done) return
    let alive = true
    const cancelled = () => !alive
    const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms))
    const ctx: DemoCtx = {
      cancelled,
      click(sel) {
        if (cancelled()) return false
        const el = [...document.querySelectorAll(sel)].find(visible)
        if (!el || (el as HTMLButtonElement).disabled) return false
        el.click()
        return true
      },
      isOn(sel) {
        const el = document.querySelector(sel)
        return el instanceof HTMLInputElement ? el.checked : el?.getAttribute('aria-pressed') === 'true'
      },
      spot(sel) {
        if (cancelled()) return
        const el = [...document.querySelectorAll(sel)].find(visible)
        if (!el) return
        clearSpot()
        el.classList.add(SPOT)
        el.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
      },
      async wait(ms) {
        let left = ms
        while (left > 0 && !cancelled()) {
          await sleep(100)
          if (!pausedRef.current) left -= 100
        }
      },
      async waitFor(sel, timeoutMs = 15000) {
        let left = timeoutMs
        while (left > 0 && !cancelled()) {
          if (document.querySelector(sel)) return true
          await sleep(150)
          left -= 150
        }
        return !!document.querySelector(sel)
      },
    }
    // Start on the next tick, so React's dev double-mount can't click twice.
    const t = window.setTimeout(() => {
      DEMO_STEPS[index].run(ctx).catch((err) => console.warn('Demo step failed', err))
    }, 30)
    return () => {
      window.clearTimeout(t)
      alive = false
    }
  }, [index, done])

  // The clock: counts only while playing, and moves on when the step's time is up
  // (for the agent run, only once its results are on screen, up to maxMs).
  useEffect(() => {
    if (done) return
    const step = DEMO_STEPS[index]
    let last = performance.now()
    const id = window.setInterval(() => {
      const now = performance.now()
      const dt = now - last
      last = now
      if (pausedRef.current) return
      elapsedRef.current += dt
      setElapsed(elapsedRef.current)
      const e = elapsedRef.current
      const ready = !step.until || !!document.querySelector(step.until)
      if ((e >= step.ms && ready) || e >= (step.maxMs ?? step.ms)) nextRef.current()
    }, 100)
    return () => window.clearInterval(id)
  }, [index, done])

  const close = useCallback(() => {
    stopSpeaking()
    clearSpot()
    onClose()
  }, [onClose])

  const replay = () => {
    stopSpeaking()
    clearSpot()
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
    elapsedRef.current = 0
    setDone(false)
    setPaused(false)
    setElapsed(0)
    setIndex(0)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close])

  useEffect(() => () => {
    stopSpeaking()
    clearSpot()
  }, [])

  const step = DEMO_STEPS[index]
  const before = DEMO_STEPS.slice(0, index).reduce((s, x) => s + x.ms, 0)
  const total = done ? TOTAL : before + Math.min(elapsed, step.ms)
  const btn = 'tap inline-flex items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold'

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 border-t-2 border-gold/60 bg-surface/95 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-10px_40px_rgba(0,0,0,0.5)] backdrop-blur" role="region" aria-label="Judge Demo">
      <div className="mx-auto max-w-4xl">
        <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-black/30 light:bg-black/10" aria-hidden>
          <div className="h-full rounded-full bg-gold transition-[width] duration-200" style={{ width: `${(total / TOTAL) * 100}%` }} />
        </div>

        {done ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xl font-extrabold sm:text-2xl">That was AgriPulse NG in 60 seconds.</p>
              <p className="text-sm text-ink-muted">Everything you saw ran in the real app. Try it yourself:</p>
            </div>
            <PhoneQr compact />
            <div className="flex gap-2">
              <button type="button" onClick={replay} className={`${btn} glass`}>
                <RotateCcw className="size-4" aria-hidden /> Replay
              </button>
              <button type="button" onClick={close} className={`${btn} bg-emerald font-bold text-slate-botanical`}>
                <X className="size-4" aria-hidden /> Close
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1" aria-live="polite">
              <p className="naira text-xs text-gold">
                {index + 1}/{DEMO_STEPS.length} · {mmss(total)} / {mmss(TOTAL)} {paused && '· paused'}
              </p>
              <p className="text-xl leading-tight font-extrabold sm:text-3xl">{step.caption}</p>
              <p className="mt-1 text-sm text-ink-muted">{step.detail}</p>
            </div>
            <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
              <button type="button" onClick={() => setPaused((p) => !p)} className={`${btn} glass`} aria-label={paused ? 'Resume demo' : 'Pause demo'}>
                {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
                <span className="hidden sm:inline">{paused ? 'Resume' : 'Pause'}</span>
              </button>
              <button type="button" onClick={next} className={`${btn} glass`} aria-label="Skip to next step">
                <SkipForward className="size-4" aria-hidden />
                <span className="hidden sm:inline">Skip</span>
              </button>
              <button type="button" onClick={close} className={`${btn} glass`} aria-label="Close demo">
                <X className="size-4" aria-hidden />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
