import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, ClipboardList, ShieldAlert } from 'lucide-react'
import type { ReportsApi } from '../agent/useReports'
import { groupByLga, SEVERITY_COLOR, timeAgo, type Severity } from '../lib/radar'
import { useNow } from '../utils/hooks'

const FILTERS: (Severity | 'All')[] = ['All', 'Critical', 'Moderate', 'Low']

export function OfficerView({ api }: { api: ReportsApi }) {
  const [severity, setSeverity] = useState<Severity | 'All'>('All')
  const [openOnly, setOpenOnly] = useState(false)
  const now = useNow()
  const groups = useMemo(() => groupByLga(api.reports, severity, openOnly), [api.reports, severity, openOnly])
  const total = groups.reduce((s, g) => s + g.reports.length, 0)
  const open = api.reports.filter((r) => r.status === 'received').length

  return (
    <main className="mx-auto max-w-3xl px-3 pt-4 pb-12 sm:px-6">
      <Link to="/" className="tap mb-3 inline-flex items-center gap-2 rounded-xl px-2 text-sm font-semibold text-emerald">
        <ArrowLeft className="size-4" aria-hidden /> Back to the farmer app
      </Link>

      <section className="glass p-4 sm:p-5">
        <h1 className="flex items-center gap-2 text-xl font-bold">
          <ClipboardList className="size-6 text-gold" aria-hidden /> Extension officer · reports by LGA
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          <span className="naira">{open}</span> open of <span className="naira">{api.reports.length}</span> reports · {api.source === 'supabase' ? 'live from Supabase' : 'sample data on this device'}
          {api.realtime === 'connected' && ' · new reports appear automatically'}
        </p>
        <p className="mt-2 flex items-start gap-2 rounded-xl border border-gold/30 bg-gold/5 p-2 text-xs text-gold">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> Demo prototype: no officer sign-in yet, so anyone with this page can mark reports visited.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filter by severity">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={severity === f}
              onClick={() => setSeverity(f)}
              className={`tap rounded-full border px-4 text-sm font-semibold ${severity === f ? 'border-emerald bg-emerald text-slate-botanical' : 'border-emerald/30'}`}
            >
              {f !== 'All' && <span className="mr-1.5 inline-block size-2.5 rounded-full align-middle" style={{ background: SEVERITY_COLOR[f] }} aria-hidden />}
              {f}
            </button>
          ))}
          <label className="tap ml-auto inline-flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} className="size-5 accent-emerald" />
            Open only
          </label>
        </div>
        {api.note && <p className="mt-2 text-xs text-gold">{api.note}</p>}
      </section>

      <p className="mt-4 mb-2 text-sm text-ink-muted"><span className="naira">{total}</span> report{total === 1 ? '' : 's'} in <span className="naira">{groups.length}</span> LGA{groups.length === 1 ? '' : 's'}</p>

      <div className="flex flex-col gap-3">
        {groups.map((g) => (
          <section key={g.lga} className="glass p-4" aria-labelledby={`lga-${g.lga}`}>
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <h2 id={`lga-${g.lga}`} className="font-bold">{g.lga} Extension Desk <span className="text-xs font-normal text-ink-muted">(sample)</span></h2>
              <span className="naira text-xs text-ink-muted">{g.open} open · {g.critical} critical</span>
            </div>
            <ul className="divide-y divide-emerald/10">
              {g.reports.map((r) => (
                <li key={r.id} className={`flex flex-wrap items-center gap-x-3 gap-y-1 py-2 ${api.fresh.includes(r.id) ? 'text-gold' : ''}`}>
                  <span className="rounded-full px-2 py-0.5 text-xs font-bold" style={{ background: `${SEVERITY_COLOR[r.severity]}26`, color: SEVERITY_COLOR[r.severity] }}>
                    {r.severity}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="font-semibold">{r.disease}</span> · {r.crop}
                    {r.sample && <span className="ml-1 text-xs text-ink-muted">(sample)</span>}
                    <span className="block text-xs text-ink-muted">
                      <span className="naira">{r.confidence}%</span> confidence · <span className="naira">{timeAgo(r.createdAtMs, now)}</span> · <span className="naira">{r.id.length > 12 ? r.id.slice(0, 8) : r.id}</span>
                    </span>
                  </span>
                  {r.status === 'visited' ? (
                    <span className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-emerald"><CheckCircle2 className="size-4" aria-hidden /> Visited</span>
                  ) : (
                    <button type="button" onClick={() => void api.markVisited(r.id)} className="tap rounded-xl border border-emerald/40 px-3 text-sm font-semibold">
                      Mark visited
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
        {groups.length === 0 && <p className="glass p-6 text-center text-sm">No reports match this filter.</p>}
      </div>
    </main>
  )
}
