import { afterEach, describe, expect, it, vi } from 'vitest'
import { withTimeout } from './withTimeout'

afterEach(() => vi.useRealTimers())

describe('withTimeout (F3 demo safety)', () => {
  it('returns the real value when the call succeeds', async () => {
    const r = await withTimeout(async () => 42, () => 0)
    expect(r.status).toBe('completed')
    expect(r.value).toBe(42)
    expect(r.fallbackReason).toBeUndefined()
  })

  it('uses the fallback and does not throw when the call fails', async () => {
    const r = await withTimeout(
      async () => {
        throw new Error('network down')
      },
      () => 'seasonal estimate',
    )
    expect(r.status).toBe('fallback')
    expect(r.value).toBe('seasonal estimate')
    expect(r.fallbackReason).toBe('Error: network down')
  })

  it('times out after 8 s and aborts the request', async () => {
    vi.useFakeTimers()
    let aborted = false
    const p = withTimeout(
      (signal) =>
        new Promise<string>(() => {
          signal.addEventListener('abort', () => (aborted = true))
        }),
      () => 'fallback',
    )
    await vi.advanceTimersByTimeAsync(7999)
    await vi.advanceTimersByTimeAsync(1)
    const r = await p
    expect(r.status).toBe('fallback')
    expect(r.fallbackReason).toBe('Timed out after 8 s')
    expect(aborted).toBe(true)
  })

  it('forceFallback (Offline demo) skips the call entirely', async () => {
    const task = vi.fn(async () => 'live')
    const r = await withTimeout(task, () => 'offline', { forceFallback: true })
    expect(task).not.toHaveBeenCalled()
    expect(r.value).toBe('offline')
    expect(r.fallbackReason).toBe('Offline demo mode')
  })

  it('reports start time and duration from the clock', async () => {
    let t = 1000
    const r = await withTimeout(
      async () => {
        t += 250
        return 'ok'
      },
      () => 'no',
      { now: () => t },
    )
    expect(r.startedAt).toBe(1000)
    expect(r.durationMs).toBe(250)
  })
})
