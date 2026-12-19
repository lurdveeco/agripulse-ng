import { Clock, ShieldCheck, TrendingUp } from 'lucide-react'
import type { RunResult } from '../agent/runAgent'
import { formatNaira, formatNairaSigned, PRICE_LABEL } from '../lib/format'
import { useCountUp } from '../utils/hooks'

function Tile({
  icon,
  label,
  value,
  signed,
  caption,
  tone,
  delay,
}: {
  icon: React.ReactNode
  label: string
  value: number
  signed?: boolean
  caption: string
  tone: 'gold' | 'emerald'
  delay: number
}) {
  const shown = useCountUp(value)
  const toneCls = tone === 'gold' ? 'text-gold [text-shadow:0_0_24px_rgba(245,158,11,0.45)]' : 'text-emerald [text-shadow:0_0_24px_rgba(16,185,129,0.45)]'
  const badge = tone === 'gold' ? 'bg-gold/15 text-gold ring-gold/40' : 'bg-emerald/15 text-emerald ring-emerald/40'
  return (
    <div className="glass fade-up min-w-0 p-4" style={{ animationDelay: `${delay}ms` }}>
      <div className={`mb-2 inline-flex size-9 items-center justify-center rounded-xl ring-1 ${badge}`}>{icon}</div>
      <p className="text-xs font-semibold text-ink-muted">{label}</p>
      <p className={`naira font-bold whitespace-nowrap ${toneCls}`} style={{ fontSize: 'clamp(1.25rem, 4.6vw, 1.9rem)' }}>
        {signed ? formatNairaSigned(shown) : formatNaira(shown)}
      </p>
      <p className="mt-0.5 text-[11px] text-ink-muted">{caption}</p>
    </div>
  )
}

export function KpiRow({ r }: { r: RunResult }) {
  const m = r.money
  const { roi } = m
  return (
    <section id="kpi" aria-label="Wealth KPIs" className="scroll-mt-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Tile
          icon={<Clock className="size-5" aria-hidden />}
          label="₦ saved by smart timing"
          value={m.timingSaved}
          caption={
            r.healthy
              ? 'Healthy leaf: no spray needed'
              : r.lowConfidence
              ? 'No spray advised until confirmed'
              : m.delayRecommended
                ? 'Spray not wasted before bad weather'
                : r.plan.safeNow
                  ? 'Safe to spray now: nothing wasted'
                  : 'Rain forecast missing: no figure'
          }
          tone="gold"
          delay={0}
        />
        <Tile
          icon={<TrendingUp className="size-5" aria-hidden />}
          label="Extra market profit"
          value={m.market.extraProfit}
          signed
          caption={m.market.hub ? `for ${m.bags} bags at ${m.market.hub.name}` : 'Farmgate is best right now'}
          tone="gold"
          delay={80}
        />
        <Tile
          icon={<ShieldCheck className="size-5" aria-hidden />}
          label={r.cures.isVirus ? 'Crop value at risk' : 'Crop value protected'}
          value={m.protect}
          caption={r.healthy ? 'Healthy leaf: no loss expected' : r.lowConfidence ? 'Waiting for a clear diagnosis' : `${r.diagnosis.yield_loss_pct}% of ${formatNaira(m.cropValue)} crop`}
          tone="emerald"
          delay={160}
        />
      </div>
      {roi.multiple !== null && roi.protect > 0 && (
        <p className="fade-up mt-3 text-sm text-ink" style={{ animationDelay: '240ms' }}>
          Spend <span className="naira font-semibold text-gold">{formatNaira(roi.spend)}</span> → protect{' '}
          <span className="naira font-semibold text-emerald">{formatNaira(roi.protect)}</span>{' '}
          <span className="naira rounded-full whitespace-nowrap bg-emerald/15 px-2 py-0.5 text-xs font-bold text-emerald">{roi.multiple}× return</span>
        </p>
      )}
      <p className="mt-1 text-[11px] text-ink-muted">Prices {PRICE_LABEL} · sample data</p>
    </section>
  )
}
