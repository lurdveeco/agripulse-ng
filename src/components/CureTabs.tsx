import { useState } from 'react'
import { FlaskConical, Leaf, TriangleAlert } from 'lucide-react'
import type { CureCalc, RunResult } from '../agent/runAgent'
import { VIRUS_NOTE } from '../data/samples'
import { formatFarm } from '../lib/dose'
import { formatNaira, PRICE_LABEL } from '../lib/format'

function CurePanel({ c, farm, checkHarvestWait }: { c: CureCalc; farm: string; checkHarvestWait: boolean }) {
  const t = c.treatment
  const d = c.dose
  return (
    <div>
      <p className="text-base font-bold">{t.active_ingredient}</p>
      <p className="text-sm text-ink-muted">{t.product} · {t.registration_note}</p>
      <div className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        <div className="rounded-xl bg-black/15 p-2 light:bg-emerald/5">
          <p className="text-[11px] text-ink-muted">Price per pack</p>
          <p className="naira font-semibold text-gold">{formatNaira(t.price_min)}–{formatNaira(t.price_max)}</p>
          <p className="text-[11px] text-ink-muted">{t.unit}</p>
        </div>
        <div className="rounded-xl bg-black/15 p-2 light:bg-emerald/5">
          <p className="text-[11px] text-ink-muted">Per 15 L knapsack</p>
          <p className="naira font-semibold">{c.doseLabel}</p>
        </div>
        <div className="rounded-xl bg-black/15 p-2 light:bg-emerald/5">
          <p className="text-[11px] text-ink-muted">For {farm}</p>
          <p className="naira font-semibold">{d.knapsacks} knapsacks</p>
          <p className="naira text-[11px] text-ink-muted">{d.packs} pack{d.packs === 1 ? '' : 's'}</p>
        </div>
        <div className="rounded-xl bg-black/15 p-2 light:bg-emerald/5">
          <p className="text-[11px] text-ink-muted">Total</p>
          <p className="naira font-bold text-gold">{formatNaira(d.costMin)}–{formatNaira(d.costMax)}</p>
        </div>
      </div>
      <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm">
        {t.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
        <li>Spray {d.knapsacks} knapsack loads to cover {farm}.</li>
        {checkHarvestWait && <li>Check the label for how many days to wait before harvest.</li>}
      </ol>
    </div>
  )
}

export function CureTabs({ r }: { r: RunResult }) {
  const [tab, setTab] = useState<'organic' | 'chemical'>('organic')
  const farm = formatFarm(r.input.farmSize, r.input.unit)
  const current = tab === 'organic' ? r.cures.organic : r.cures.chemical
  if (r.healthy) {
    return (
      <section className="glass fade-up p-4 sm:p-5" style={{ animationDelay: '160ms' }} aria-labelledby="cure-h">
        <h2 id="cure-h" className="mb-2 text-lg font-bold">No spray needed</h2>
        <p className="text-sm text-ink-muted">This leaf looks healthy, so there is nothing to buy or mix. Check 20 plants in a W shape every week.</p>
      </section>
    )
  }
  return (
    <section className="glass fade-up p-4 sm:p-5" style={{ animationDelay: '160ms' }} aria-labelledby="cure-h">
      <h2 id="cure-h" className="mb-3 text-lg font-bold">Cure, dosage &amp; price</h2>

      <div role="tablist" aria-label="Cure type" className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-black/20 p-1 light:bg-emerald/10">
        {(
          [
            ['organic', 'Organic', <Leaf key="o" className="size-4" aria-hidden />],
            ['chemical', 'Chemical (NAFDAC-registered)', <FlaskConical key="c" className="size-4" aria-hidden />],
          ] as const
        ).map(([id, label, icon]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`tap inline-flex items-center justify-center gap-1.5 rounded-lg px-2 text-[13px] font-semibold ${
              tab === id ? 'bg-emerald text-slate-botanical' : 'text-ink-muted'
            }`}
          >
            {icon}
            {label}
          </button>
        ))}
      </div>

      {r.cures.isVirus && tab === 'chemical' && (
        <p className="mb-3 rounded-xl border border-critical/40 bg-critical/10 p-3 text-sm font-semibold">{VIRUS_NOTE}</p>
      )}

      <div role="tabpanel">
        {r.lowConfidence ? (
          <p className="text-sm text-ink-muted">No cure advice until the diagnosis is confirmed. Retake the photo or show the leaf to your extension officer.</p>
        ) : current ? (
          <CurePanel c={current} farm={farm} checkHarvestWait={!r.sample} />
        ) : (
          <p className="text-sm text-ink-muted">No {tab} option for this problem.</p>
        )}
      </div>

      <p className="mt-4 flex items-start gap-2 rounded-xl border border-gold/50 bg-gold/10 p-3 text-sm font-semibold text-gold" role="note">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        Verify exact chemical dosage with a certified agro-dealer before spraying. Always read the label.
      </p>
      <p className="mt-1.5 text-[11px] text-ink-muted">Prices {PRICE_LABEL} · sample data</p>
    </section>
  )
}
