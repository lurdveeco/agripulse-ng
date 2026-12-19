import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ClipboardList, Radar, Radio, Smartphone, TriangleAlert } from 'lucide-react'
import { isOwnRun, type ReportsApi } from '../agent/useReports'
import type { RunResult } from '../agent/runAgent'
import { KWARA_LGAS } from '../data/places'
import { centroid, fitProjection, jitter, KWARA_OUTLINE, NIGERIA_OUTLINE, pointInPolygon, toPath, voronoiCells, type LonLat } from '../lib/mapGeo'
import { earlyWarning, SEVERITY_COLOR, timeAgo, type RadarReport, type Severity } from '../lib/radar'
import { useNow } from '../utils/hooks'

const W = 400
const proj = fitProjection(KWARA_OUTLINE, W, 14)
const SITES: LonLat[] = KWARA_LGAS.map((p) => [p.lon, p.lat])
const CELLS = voronoiCells(SITES, KWARA_OUTLINE)
const CELL_PATHS = CELLS.map((c) => toPath(c, proj.project))
const LABEL_AT = CELLS.map((c, i) => proj.project(c.length ? centroid(c) : SITES[i]))

const INSET_W = 96
const inset = fitProjection(NIGERIA_OUTLINE, INSET_W, 4)

function Dot({ r, at, fresh }: { r: RadarReport; at: [number, number]; fresh: boolean }) {
  const color = SEVERITY_COLOR[r.severity]
  const size = r.severity === 'Critical' ? 6 : r.severity === 'Moderate' ? 5 : 4
  const open = r.status === 'received'
  return (
    <g>
      {open && <circle cx={at[0]} cy={at[1]} r={size} fill={color} className="hotspot-pulse" />}
      {fresh && (
        <>
          <circle cx={at[0]} cy={at[1]} r={size} fill="none" stroke={color} strokeWidth={2} className="hotspot-ripple" />
          <circle cx={at[0]} cy={at[1]} r={size + 5} fill="none" stroke="#fff" strokeWidth={1.5} />
        </>
      )}
      <circle cx={at[0]} cy={at[1]} r={size} fill={color} stroke={open ? '#0B1410' : '#94a3b8'} strokeWidth={1.2} opacity={open ? 1 : 0.55}>
        <title>{`${r.disease} · ${r.lga} · ${r.severity} · ${r.status}${r.sample ? ' (sample)' : ''}`}</title>
      </circle>
    </g>
  )
}

export function RadarCard({ api, result }: { api: ReportsApi; result: RunResult | null }) {
  const now = useNow()
  const recent = useMemo(() => api.reports.filter((r) => now - r.createdAtMs <= 30 * 86_400_000), [api.reports, now])
  const inKwara = recent.filter((r) => pointInPolygon([r.lon, r.lat], KWARA_OUTLINE))
  const outside = recent.filter((r) => !pointInPolygon([r.lon, r.lat], KWARA_OUTLINE))
  const openByLga = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of recent) if (r.status === 'received' && now - r.createdAtMs <= 7 * 86_400_000) m.set(r.lga, (m.get(r.lga) ?? 0) + 1)
    return m
  }, [recent, now])
  // Same rule as the agent's route step: other farms' reports plus this run's own, not this device's repeat runs.
  const warning = result && !result.diagnosis.healthy && result.diagnosis.source !== 'fallback'
    ? earlyWarning(
        result.place,
        api.reports.filter((r) => !isOwnRun(r.id) || r.id === result.report.id),
        result.diagnosis.disease,
        result.sample?.crop ?? result.input.crop,
        now,
      )
    : null
  const selected = result?.place.name

  return (
    <section className="glass fade-up p-4 sm:p-5" aria-labelledby="radar-h">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="radar-h" className="flex items-center gap-2 text-lg font-bold">
          <Radar className="size-5 text-emerald" aria-hidden /> Outbreak radar
        </h2>
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${api.realtime === 'connected' ? 'bg-emerald/15 text-emerald' : 'bg-gold/15 text-gold'}`}>
          <Radio className="size-3.5" aria-hidden />
          {api.realtime === 'connected' ? 'Live: Supabase Realtime' : api.realtime === 'connecting' ? 'Connecting…' : 'Demo: this device'}
        </span>
      </div>

      {warning?.show && (
        <p className="mb-3 flex items-start gap-2 rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm font-semibold text-gold" role="alert">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {warning.message.replace(/^⚠\s*/, '')}
        </p>
      )}

      <div className="relative">
        <svg viewBox={`0 0 ${W} ${proj.height.toFixed(0)}`} className="w-full" role="img" aria-label={`Map of Kwara's 16 LGAs with ${inKwara.length} reports in the last 30 days`}>
          {CELL_PATHS.map((d, i) => {
            const name = KWARA_LGAS[i].name
            const n = openByLga.get(name) ?? 0
            return (
              <path
                key={name}
                d={d}
                fill={n ? `rgba(239,68,68,${Math.min(0.08 + n * 0.1, 0.4)})` : 'rgba(16,185,129,0.06)'}
                stroke={name === selected ? '#F59E0B' : 'rgba(16,185,129,0.45)'}
                strokeWidth={name === selected ? 2.5 : 1}
              >
                <title>{`${name} LGA · ${n} open report${n === 1 ? '' : 's'} in 7 days`}</title>
              </path>
            )
          })}
          {LABEL_AT.map(([x, y], i) => (
            <text key={i} x={x} y={y} textAnchor="middle" className="fill-ink-muted" fontSize={10} style={{ paintOrder: 'stroke', stroke: 'var(--surface, #0B1410)', strokeWidth: 3 }}>
              {KWARA_LGAS[i].name.replace(/^Ilorin (\w)\w+$/, 'Ilorin $1')}
            </text>
          ))}
          {inKwara
            .slice()
            .reverse()
            .map((r) => {
              const [dx, dy] = jitter(r.id)
              return <Dot key={r.id} r={r} at={proj.project([r.lon + dx, r.lat + dy])} fresh={api.fresh.includes(r.id)} />
            })}
        </svg>

        {/* Nigeria inset */}
        <svg
          viewBox={`0 0 ${INSET_W} ${inset.height.toFixed(0)}`}
          className="absolute top-0 right-0 w-[22%] min-w-16 rounded-lg border border-emerald/20 bg-surface/80"
          role="img"
          aria-label="Inset: Kwara within Nigeria"
        >
          <path d={toPath(NIGERIA_OUTLINE, inset.project)} fill="rgba(16,185,129,0.08)" stroke="rgba(16,185,129,0.5)" strokeWidth={0.8} />
          <path d={toPath(KWARA_OUTLINE, inset.project)} fill="rgba(16,185,129,0.5)" />
          {outside.map((r) => {
            const [x, y] = inset.project([r.lon, r.lat])
            return <circle key={r.id} cx={x} cy={y} r={2.2} fill={SEVERITY_COLOR[r.severity]} />
          })}
        </svg>
      </div>

      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-muted">
        {(Object.keys(SEVERITY_COLOR) as Severity[]).map((s) => (
          <span key={s} className="inline-flex items-center gap-1">
            <span className="size-2.5 rounded-full" style={{ background: SEVERITY_COLOR[s] }} /> {s}
          </span>
        ))}
        <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-full bg-slate-400/60" /> Visited</span>
        <span>Last 30 days · shapes approximate</span>
      </div>

      {result && (
        <div data-demo="receipt" className="mt-4 rounded-xl border border-emerald/30 bg-emerald/5 p-3 text-sm" aria-label="Routing receipt">
          <p className="mb-1 flex items-center gap-1 font-semibold"><ClipboardList className="size-4 text-emerald" aria-hidden /> Routing receipt</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
            <dt className="text-ink-muted">Report ID</dt><dd className="naira break-all">{result.report.id}</dd>
            <dt className="text-ink-muted">LGA desk</dt><dd>{result.report.desk}</dd>
            <dt className="text-ink-muted">Status</dt><dd className={`font-semibold ${result.report.status === 'Received' ? 'text-emerald' : 'text-gold'}`}>{result.report.status}</dd>
            <dt className="text-ink-muted">Saved</dt><dd>{result.report.savedTo === 'supabase' ? 'Supabase' : result.report.savedTo === 'device' ? 'This device only (demo)' : result.diagnosis.healthy ? 'No report needed: no disease found' : 'Not saved (low confidence): show the leaf to your extension officer'}</dd>
          </dl>
        </div>
      )}

      <h3 className="mt-4 mb-1 text-sm font-semibold">Latest reports</h3>
      <ul className="divide-y divide-emerald/10 text-sm">
        {recent.slice(0, 5).map((r) => (
          <li key={r.id} className={`flex items-center gap-2 py-2 ${api.fresh.includes(r.id) ? 'text-gold' : ''}`}>
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: SEVERITY_COLOR[r.severity] }} aria-hidden />
            <span className="min-w-0 flex-1 truncate">
              {r.disease} · {r.lga}
              {r.sample && <span className="ml-1 text-xs text-ink-muted">(sample)</span>}
            </span>
            <span className="naira shrink-0 text-xs text-ink-muted">{timeAgo(r.createdAtMs, now)}</span>
          </li>
        ))}
      </ul>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button type="button" data-demo="simulate" onClick={() => void api.simulate()} className="tap glass inline-flex items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold">
          <Smartphone className="size-4 text-emerald" aria-hidden /> Simulate a report from another phone
        </button>
        <Link to="/officer" className="tap glass inline-flex items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold">
          <ClipboardList className="size-4 text-gold" aria-hidden /> Open extension officer view
        </Link>
      </div>
      {api.note && <p className="mt-2 text-xs text-gold">{api.note}</p>}
      <p className="mt-1 text-[11px] text-ink-muted">Reports are routed to "{'{LGA}'} Extension Desk (sample)". No names or phone numbers are stored.</p>
    </section>
  )
}
