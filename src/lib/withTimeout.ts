/**
 * F3 demo safety: run an external call with an 8 s timeout and try/catch.
 * On timeout, error, or when fallbacks are forced (Offline demo switch),
 * return the step's labelled fallback instead of throwing. Never rejects.
 */

export const DEFAULT_TIMEOUT_MS = 8000
/** Gemini Vision steps: the server gives Gemini 25 s, so the browser waits a little longer. */
export const GEMINI_STEP_TIMEOUT_MS = 30_000

export type StepStatus = 'completed' | 'fallback'

export interface StepOutcome<T> {
  value: T
  status: StepStatus
  /** Why the fallback was used */
  fallbackReason?: string
  /** Epoch ms when the step started */
  startedAt: number
  durationMs: number
}

export interface TimeoutOptions {
  timeoutMs?: number
  /** Offline demo switch: skip the call and use the fallback */
  forceFallback?: boolean
  /** Injectable clock for tests */
  now?: () => number
}

export async function withTimeout<T>(
  task: (signal: AbortSignal) => Promise<T>,
  fallback: () => T,
  { timeoutMs = DEFAULT_TIMEOUT_MS, forceFallback = false, now = Date.now }: TimeoutOptions = {},
): Promise<StepOutcome<T>> {
  const startedAt = now()
  const done = (value: T, status: StepStatus, fallbackReason?: string): StepOutcome<T> => ({
    value,
    status,
    ...(fallbackReason ? { fallbackReason } : {}),
    startedAt,
    durationMs: Math.max(0, now() - startedAt),
  })

  if (forceFallback) return done(fallback(), 'fallback', 'Offline demo mode')

  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<'timeout'>((resolve) => {
    timer = setTimeout(() => resolve('timeout'), timeoutMs)
  })

  try {
    const winner = await Promise.race([task(controller.signal).then((v) => ({ v })), timeout])
    if (winner === 'timeout') {
      controller.abort()
      return done(fallback(), 'fallback', `Timed out after ${Math.round(timeoutMs / 1000)} s`)
    }
    return done(winner.v, 'completed')
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return done(fallback(), 'fallback', `Error: ${msg}`)
  } finally {
    clearTimeout(timer)
  }
}
