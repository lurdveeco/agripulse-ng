/**
 * Outbreak reports for the radar and the officer view.
 * - Live: public columns from Supabase, plus Realtime INSERT/UPDATE on farm_reports.
 * - Demo: the 12 sample reports plus this device's own reports; other tabs on
 *   this computer get new reports through a BroadcastChannel ("second phone" demo).
 * Every call has the 8 s timeout and a labelled fallback.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { placeById, KWARA_LGAS } from '../data/places'
import { SAMPLES, sampleById, type SampleId } from '../data/samples'
import { sampleReports } from '../data/sampleReports'
import { mergeReports, type RadarReport } from '../lib/radar'
import { withTimeout } from '../lib/withTimeout'
import type { RunResult } from './runAgent'
import { fetchReportsRemote, localReports, markVisitedRemote, rowToReport, saveLocalReport, saveReportRemote, supabase, supabaseConfigured } from './services'

const VISITED_KEY = 'agripulse.visited'
const CHANNEL = 'agripulse-reports'
const FRESH_MS = 8000
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface SentReport {
  /** The report id, or null when Supabase will assign it and Realtime delivers it */
  id: string | null
  disease: string
  lga: string
  /** True only when Supabase saved it; false means it stayed on this device */
  saved: boolean
}

type Msg = { type: 'insert'; report: RadarReport } | { type: 'visited'; id: string }

function visitedOverrides(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(VISITED_KEY) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

function rememberVisited(id: string) {
  try {
    localStorage.setItem(VISITED_KEY, JSON.stringify([id, ...visitedOverrides().filter((x) => x !== id)].slice(0, 200)))
  } catch {
    /* storage blocked: lasts for this visit */
  }
}

const applyVisited = (rs: RadarReport[]) => {
  const v = new Set(visitedOverrides())
  return rs.map((r) => (v.has(r.id) ? { ...r, status: 'visited' as const } : r))
}

/** Reports this device saved from its own agent runs while not connected (ids "AP-…"). */
export const isOwnRun = (id: string) => id.startsWith('AP-')

/** Keep only this device's latest own report per LGA + disease, so repeat demo runs don't pile up. */
function tidyOwn(rs: RadarReport[]): RadarReport[] {
  const seen = new Set<string>()
  return rs.filter((r) => {
    if (!isOwnRun(r.id)) return true
    const key = `${r.lga}|${r.disease}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function reportLabel(r: Pick<RadarReport, 'disease' | 'lga' | 'state'>) {
  return `New ${r.disease} report · ${r.lga}${r.state === 'Kwara' ? ' LGA' : ''}`
}

export interface ReportsApi {
  reports: RadarReport[]
  fresh: string[]
  source: 'supabase' | 'sample'
  realtime: 'connected' | 'connecting' | 'off'
  note: string | null
  addFromRun: (r: RunResult) => void
  markVisited: (id: string) => Promise<void>
  /** A report from "another phone" (random), or from the feature-phone USSD menu (given crop and LGA). */
  simulate: (opts?: { sampleId?: SampleId; placeId?: string }) => Promise<SentReport>
}

export function useReports(onNew: (message: string) => void, offline: boolean): ReportsApi {
  const [reports, setReports] = useState<RadarReport[]>(() => tidyOwn(applyVisited(mergeReports(sampleReports(Date.now()), localReports()))))
  const [fresh, setFresh] = useState<string[]>([])
  const [source, setSource] = useState<'supabase' | 'sample'>('sample')
  const [realtime, setRealtime] = useState<ReportsApi['realtime']>(supabaseConfigured ? 'connecting' : 'off')
  const [note, setNote] = useState<string | null>(supabaseConfigured ? null : 'Sample data (Demo mode). Connect Supabase for live reports.')
  const channelRef = useRef<BroadcastChannel | null>(null)
  const onNewRef = useRef(onNew)
  useEffect(() => {
    onNewRef.current = onNew
  }, [onNew])

  const incoming = useCallback((r: RadarReport, announce: boolean) => {
    setReports((cur) => tidyOwn(applyVisited(mergeReports(cur, [r]))))
    setFresh((f) => (f.includes(r.id) ? f : [r.id, ...f]))
    window.setTimeout(() => setFresh((f) => f.filter((id) => id !== r.id)), FRESH_MS)
    if (announce) onNewRef.current(reportLabel(r))
  }, [])

  // Initial load from Supabase (falls back to samples) + Realtime subscription.
  useEffect(() => {
    if (!supabaseConfigured || offline) return
    let cancelled = false
    withTimeout((signal) => fetchReportsRemote(30, signal), () => null).then((out) => {
      if (cancelled) return
      if (out.status === 'completed' && out.value) {
        setReports(tidyOwn(applyVisited(mergeReports(out.value, localReports()))))
        setSource('supabase')
        setNote(null)
      } else {
        setNote(`Fallback used: showing sample reports (${out.fallbackReason})`)
      }
    })
    const db = supabase()
    const ch = db
      ?.channel('farm_reports_radar')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'farm_reports' }, (p) =>
        incoming(rowToReport(p.new as Parameters<typeof rowToReport>[0]), true),
      )
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'farm_reports' }, (p) =>
        setReports((cur) => mergeReports(cur, [rowToReport(p.new as Parameters<typeof rowToReport>[0])])),
      )
      .subscribe((status) => {
        if (cancelled) return
        setRealtime(status === 'SUBSCRIBED' ? 'connected' : status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED' ? 'off' : 'connecting')
      })
    return () => {
      cancelled = true
      if (ch) db?.removeChannel(ch)
    }
  }, [offline, incoming])

  // Cross-tab demo channel (works with no keys).
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const ch = new BroadcastChannel(CHANNEL)
    channelRef.current = ch
    ch.onmessage = (e: MessageEvent<Msg>) => {
      const m = e.data
      if (m?.type === 'insert') incoming(m.report, true)
      if (m?.type === 'visited') {
        const id = m.id
        setReports((cur) => cur.map((r) => (r.id === id ? { ...r, status: 'visited' } : r)))
      }
    }
    return () => {
      ch.close()
      channelRef.current = null
    }
  }, [incoming])

  const broadcast = (m: Msg) => channelRef.current?.postMessage(m)

  const addFromRun = useCallback(
    (res: RunResult) => {
      if (res.report.savedTo === 'not saved') return
      const r: RadarReport = {
        id: res.report.id,
        createdAtMs: Date.now(),
        crop: res.sample?.crop ?? res.input.crop,
        lga: res.place.name,
        state: res.place.state,
        lat: res.place.lat,
        lon: res.place.lon,
        disease: res.diagnosis.disease,
        severity: res.diagnosis.severity,
        confidence: res.diagnosis.confidence,
        status: 'received',
        sample: res.diagnosis.source !== 'gemini',
      }
      incoming(r, false)
      if (res.report.savedTo === 'device') broadcast({ type: 'insert', report: r })
    },
    [incoming],
  )

  const markVisited = useCallback(
    async (id: string) => {
      setReports((cur) => cur.map((r) => (r.id === id ? { ...r, status: 'visited' } : r)))
      broadcast({ type: 'visited', id })
      if (supabaseConfigured && UUID.test(id)) {
        const out = await withTimeout((signal) => markVisitedRemote(id, signal), () => undefined, { forceFallback: offline })
        if (out.status === 'fallback') {
          rememberVisited(id)
          setNote(`Fallback used: marked visited on this device only (${out.fallbackReason})`)
        }
      } else {
        rememberVisited(id)
      }
    },
    [offline],
  )

  /** A report "from a second phone": a real insert when live, a local one in Demo mode. */
  const simulate = useCallback(async (opts?: { sampleId?: SampleId; placeId?: string }): Promise<SentReport> => {
    const sample = sampleById(opts?.sampleId) ?? SAMPLES[Math.floor(Math.random() * SAMPLES.length)]
    const p = placeById(opts?.placeId ?? KWARA_LGAS[Math.floor(Math.random() * KWARA_LGAS.length)].id)
    const sent = { disease: sample.preset.disease, lga: p.name }
    if (supabaseConfigured && !offline) {
      const out = await withTimeout(
        (signal) => saveReportRemote({ crop: sample.crop, lga: p.name, state: p.state, lat: p.lat, lon: p.lon, note: '', preset: sample.preset }, signal),
        () => null,
      )
      // Realtime delivers it, with the toast and ripple
      if (out.status === 'completed' && out.value) return { ...sent, id: out.value.id, saved: true }
      setNote(`Fallback used: simulated on this device (${out.status === 'completed' ? 'no id returned' : out.fallbackReason})`)
    }
    const r: RadarReport = {
      id: `SIM-${Date.now().toString(36).toUpperCase().slice(-6)}`,
      createdAtMs: Date.now(),
      crop: sample.crop,
      lga: p.name,
      state: p.state,
      lat: p.lat,
      lon: p.lon,
      disease: sample.preset.disease,
      severity: sample.preset.severity,
      confidence: sample.preset.confidence,
      status: 'received',
      sample: true,
    }
    saveLocalReport(r)
    incoming(r, true)
    broadcast({ type: 'insert', report: r })
    return { ...sent, id: r.id, saved: false }
  }, [offline, incoming])

  return { reports, fresh, source, realtime, note, addFromRun, markVisited, simulate }
}
