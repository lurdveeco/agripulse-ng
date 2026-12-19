import { CloudRain, Droplets, Thermometer, Wind } from 'lucide-react'
import type { RunResult } from '../agent/runAgent'
import { formatNaira } from '../lib/format'
import { hourOf, maxRainAhead, SPRAY_RULES, type HourRating } from '../lib/sprayWindow'

function Gauge({ icon, label, value, unit, pct, warn }: { icon: React.ReactNode; label: string; value: string; unit: string; pct: number; warn: boolean }) {
  return (
    <div className="min-w-0 rounded-xl bg-black/15 p-3 light:bg-emerald/5">
      <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
        {icon}
        {label}
      </div>
      <p className="naira mt-1 text-xl font-bold whitespace-nowrap">
        {value}
        <span className="text-xs font-medium text-ink-muted"> {unit}</span>
      </p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
        <div className={`h-full rounded-full ${warn ? 'bg-critical' : 'bg-emerald'}`} style={{ width: `${Math.max(4, Math.min(100, pct))}%` }} />
      </div>
    </div>
  )
}

const BLOCK: Record<HourRating, string> = {
  safe: 'bg-emerald',
  marginal: 'bg-gold',
  unsafe: 'bg-critical',
}

export function SprayPlanner({ r }: { r: RunResult }) {
  const f = r.forecast
  const c = f.current
  const rain3 = maxRainAhead(f.hours, f.nowIndex)
  const w = r.window
  // Good weather is not advice to spray: only say "safe to spray" when there is a clear problem to treat.
  const hold = r.healthy ? 'NO SPRAY NEEDED · this leaf looks healthy' : r.lowConfidence ? 'DO NOT SPRAY YET · the diagnosis is not clear' : null
  const safeNow = r.plan.safeNow && !hold
  const inWindow = (i: number) => w !== null && !hold && i >= w.startIndex && i < w.startIndex + w.durationH

  return (
    <section className="glass fade-up p-4 sm:p-5" style={{ animationDelay: '200ms' }} aria-labelledby="spray-h">
      <h2 id="spray-h" className="mb-3 text-lg font-bold">Weather-smart spray planner</h2>

      <div
        className={`mb-4 rounded-xl p-3 font-bold ${
          safeNow ? 'bg-emerald/15 text-emerald ring-1 ring-emerald/50' : 'bg-gradient-to-r from-gold/25 to-critical/25 text-ink ring-1 ring-gold/50'
        }`}
        role="status"
      >
        {hold ? (
          <span>{hold}</span>
        ) : safeNow ? (
          <span>SAFE TO SPRAY NOW{w ? <span className="naira font-medium"> · until {w.end.slice(11, 16)}</span> : null}</span>
        ) : (
          <span>
            DELAY SPRAYING
            {r.money.timingSaved > 0 && (
              <>
                {' '}— SAVE <span className="naira text-gold">{formatNaira(r.money.timingSaved)}</span>
              </>
            )}
            {' · '}
            {r.windowLabel ? (
              <>
                Best window: <span className="naira">{r.windowLabel}</span>
              </>
            ) : rain3 === null ? (
              'Rain forecast missing: check the sky and try again later'
            ) : (
              'No safe 2-hour window in the next 48 h'
            )}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Gauge icon={<Thermometer className="size-3.5" aria-hidden />} label="Temperature" value={c.tempC.toFixed(1)} unit="°C" pct={(c.tempC / 45) * 100} warn={c.tempC > SPRAY_RULES.tempUnsafeC} />
        <Gauge icon={<Droplets className="size-3.5" aria-hidden />} label="Humidity" value={String(Math.round(c.humidityPct))} unit="%" pct={c.humidityPct} warn={false} />
        <Gauge icon={<Wind className="size-3.5" aria-hidden />} label="Wind" value={c.windKmh.toFixed(1)} unit="km/h" pct={(c.windKmh / 30) * 100} warn={c.windKmh >= SPRAY_RULES.windUnsafeKmh} />
        <Gauge icon={<CloudRain className="size-3.5" aria-hidden />} label="Rain chance (3 h)" value={rain3 === null ? '?' : String(rain3)} unit={rain3 === null ? 'unknown' : '%'} pct={rain3 ?? 0} warn={rain3 === null || rain3 >= SPRAY_RULES.rainUnsafePct} />
      </div>

      <p className="mt-4 mb-1.5 text-sm font-semibold">Next 48 hours</p>
      <div className="overflow-x-auto overflow-y-hidden pb-1">
        <div className="grid min-w-[300px] grid-cols-[repeat(24,minmax(0,1fr))] gap-x-[3px] gap-y-5 pb-4">
          {r.plan.rated.map((h, i) => {
            const past = i < f.nowIndex
            return (
              <div
                key={h.time}
                title={`${h.time.replace('T', ' ')} · ${h.rating}${h.reasons.length ? `: ${h.reasons.join(', ')}` : ''}`}
                className={`relative h-7 rounded-[4px] ${BLOCK[h.rating]} ${past ? 'opacity-20' : 'opacity-90'} ${
                  inWindow(i) ? 'ring-2 ring-gold ring-offset-1 ring-offset-surface' : ''
                } ${i === f.nowIndex ? 'outline outline-2 outline-white/80' : ''}`}
              >
                {hourOf(h.time) % 6 === 0 && (
                  <span className="naira absolute -bottom-4 left-0 text-[9px] text-ink-muted">{h.time.slice(11, 13)}</span>
                )}
              </div>
            )
          })}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-muted">
        <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm bg-emerald" /> Safe</span>
        <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm bg-gold" /> Marginal</span>
        <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm bg-critical" /> Unsafe: rain ≥ 40% within 3 h, wind ≥ 20 km/h, &gt; 34°C, or night</span>
        <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm ring-2 ring-gold" /> Best 2-hour window</span>
      </div>
      <p className="naira mt-2 text-[11px] text-ink-muted">
        {f.sourceLabel} · observed {f.observedAt.replace('T', ' ')} WAT{f.rainForced ? ' · demo rain forced' : ''}
      </p>
    </section>
  )
}
