import { useState } from 'react'
import { Camera, ScanSearch, Send, Sun } from 'lucide-react'
import type { RunResult } from '../agent/runAgent'
import { formatNaira } from '../lib/format'
import { scaleBox } from '../lib/scaleBox'
import type { Lesion, Severity } from '../lib/validateDiagnosis'
import { useElementSize } from '../utils/hooks'

/** F2: photo with lesion boxes scaled to the displayed size and redrawn on resize. */
function LesionImage({ src, lesions }: { src: string; lesions: Lesion[] }) {
  const { ref, w, h } = useElementSize<HTMLDivElement>()
  return (
    // self-start: in a grid row the wrapper must not stretch taller than the photo, or the boxes drift below it.
    <div ref={ref} className="relative self-start overflow-hidden rounded-xl">
      <img src={src} alt="Leaf with the areas the AI looked at outlined" className="block h-auto w-full" />
      {w > 0 &&
        lesions.map((l, i) => {
          const b = scaleBox(l.box_2d, w, h)
          const labelBelow = b.top < 22
          return (
            <div
              key={i}
              className="pointer-events-none absolute rounded-lg border-2 border-emerald shadow-[0_0_0_1px_rgba(0,0,0,0.35),0_0_14px_rgba(16,185,129,0.55)]"
              style={{ left: b.left, top: b.top, width: b.width, height: b.height }}
            >
              <span
                className={`absolute left-0 rounded-md bg-emerald px-1.5 py-0.5 text-[10px] leading-none font-bold whitespace-nowrap text-slate-botanical ${
                  labelBelow ? 'top-full mt-1' : 'bottom-full mb-1'
                }`}
              >
                {l.label}
              </span>
            </div>
          )
        })}
    </div>
  )
}

function ConfidenceRing({ value }: { value: number }) {
  const r = 26
  const c = 2 * Math.PI * r
  const color = value >= 60 ? '#10B981' : value >= 40 ? '#F59E0B' : '#EF4444'
  return (
    <div className="relative size-16 shrink-0" role="img" aria-label={`Confidence ${value}%`}>
      <svg viewBox="0 0 64 64" className="size-16 -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="6" />
        <circle cx="32" cy="32" r={r} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" strokeDasharray={`${(value / 100) * c} ${c}`} />
      </svg>
      <span className="naira absolute inset-0 grid place-items-center text-sm font-bold">{value}%</span>
    </div>
  )
}

const SEV: Record<Severity, string> = {
  Low: 'bg-emerald/15 text-emerald ring-emerald/40',
  Moderate: 'bg-gold/15 text-gold ring-gold/40',
  Critical: 'bg-critical/15 text-critical ring-critical/50',
}

export function DiagnosisCard({ r }: { r: RunResult }) {
  const d = r.diagnosis
  const [sent, setSent] = useState(false)
  return (
    <section className="glass fade-up p-4 sm:p-5" style={{ animationDelay: '120ms' }} aria-labelledby="dx-h">
      <h2 id="dx-h" className="mb-3 flex items-center gap-2 text-lg font-bold">
        <ScanSearch className="size-5 text-emerald" aria-hidden /> Diagnosis · Where the AI looked
      </h2>
      <div className="grid gap-4 md:grid-cols-2">
        {r.imageUrl ? (
          <LesionImage src={r.imageUrl} lesions={d.lesions} />
        ) : (
          <div className="grid aspect-square place-items-center rounded-xl border border-dashed border-emerald/30 text-sm text-ink-muted">No photo</div>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <ConfidenceRing value={d.confidence} />
            <div className="min-w-0">
              <p className="text-lg leading-tight font-bold">{d.disease}</p>
              <p className="text-sm text-ink-muted italic">{d.pathogen}</p>
              <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-xs font-bold ring-1 ${SEV[d.severity]}`}>{d.severity}</span>
            </div>
          </div>

          {r.lowConfidence ? (
            <div className="mt-4 rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm">
              <p className="font-semibold text-gold">I'm not sure yet. Please retake the photo:</p>
              <ul className="mt-2 space-y-1.5">
                <li className="flex items-center gap-2"><Sun className="size-4 text-gold" aria-hidden /> Use daylight, no flash</li>
                <li className="flex items-center gap-2"><Camera className="size-4 text-gold" aria-hidden /> One leaf only</li>
                <li className="flex items-center gap-2"><ScanSearch className="size-4 text-gold" aria-hidden /> Fill the frame with the leaf</li>
              </ul>
              <button
                type="button"
                onClick={() => setSent(true)}
                disabled={sent}
                className="tap mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gold px-3 font-bold text-slate-botanical disabled:opacity-80"
              >
                <Send className="size-4" aria-hidden /> {sent ? 'Sent to LGA extension desk' : 'Send to LGA extension desk'}
              </button>
              {sent && (
                <p className="mt-1.5 text-[12px] text-ink-muted" role="status">
                  Routing receipt: {r.report.id} · {r.report.desk} · {r.report.status}
                </p>
              )}
            </div>
          ) : (
            <>
              <p className="mt-3 text-sm">
                <span className="naira font-bold text-gold">{d.leaf_area_pct}%</span> of the leaf area affected (estimate)
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-muted">
                {d.symptoms.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
              <p className="mt-3 rounded-xl border border-critical/30 bg-critical/10 p-3 text-sm">
                If untreated: about <span className="naira font-bold">{d.yield_loss_pct}%</span> yield loss ≈{' '}
                <span className="naira font-bold text-critical">{formatNaira(r.money.protect)}</span> on your farm
              </p>
            </>
          )}
          <p className="mt-2 text-[11px] text-ink-muted">
            Source: {d.source === 'preset' ? 'offline sample answer' : d.source === 'gemini' ? 'Gemini Vision' : 'fallback'}
          </p>
        </div>
      </div>
    </section>
  )
}
