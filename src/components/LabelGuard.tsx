import { useMemo, useRef, useState } from 'react'
import { Camera, CheckCircle2, CircleHelp, OctagonX, ScanLine, ShieldCheck, TriangleAlert } from 'lucide-react'
import type { RunResult } from '../agent/runAgent'
import { readLabelRemote } from '../agent/services'
import { concentrationFrom, sampleLabels } from '../data/sampleLabels'
import { checkLabel, type LabelCheckResult, type LabelFields, type LabelVerdict } from '../lib/labelCheck'
import { GEMINI_STEP_TIMEOUT_MS, withTimeout } from '../lib/withTimeout'
import { downscaleImage } from '../utils/image'

const VERDICT: Record<LabelVerdict, { text: string; cls: string; Icon: typeof CheckCircle2 }> = {
  match: { text: 'Matches recommendation', cls: 'border-emerald/50 bg-emerald/10 text-emerald', Icon: CheckCircle2 },
  wrong_ingredient: { text: 'Wrong active ingredient', cls: 'border-gold/50 bg-gold/10 text-gold', Icon: TriangleAlert },
  expired_or_unregistered: { text: 'Expired or no NAFDAC number printed', cls: 'border-critical/50 bg-critical/10 text-critical', Icon: OctagonX },
  unreadable: { text: "Can't read the label: retake", cls: 'border-ink-muted/40 bg-black/10 text-ink', Icon: CircleHelp },
}

const FIELD_LABELS: [keyof LabelFields, string][] = [
  ['productName', 'Product'],
  ['activeIngredient', 'Active ingredient'],
  ['concentration', 'Concentration'],
  ['nafdacNumber', 'NAFDAC number'],
  ['batch', 'Batch'],
  ['manufactureDate', 'Manufactured'],
  ['expiryDate', 'Expiry'],
]

interface Scan {
  imageUrl: string
  fields: LabelFields | null
  result: LabelCheckResult
  fallbackReason?: string
  source: string
}

export function LabelGuard({ r }: { r: RunResult }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [scan, setScan] = useState<Scan | null>(null)
  const [busy, setBusy] = useState(false)
  const chemSpec = r.sample?.cures.chemical
  const chem = r.cures.chemical?.treatment
  const recommended = useMemo(
    () => [chem?.active_ingredient, r.cures.organic?.treatment.active_ingredient].filter((x): x is string => Boolean(x)),
    [chem, r.cures.organic],
  )
  const labels = useMemo(() => {
    const active = chem?.active_ingredient ?? chemSpec?.active_ingredient ?? 'emamectin benzoate'
    return sampleLabels(active, concentrationFrom(chem?.product ?? chemSpec?.product ?? ''))
  }, [chem, chemSpec])
  const today = r.forecast.observedAt.slice(0, 10)

  function pickSample(id: 'good' | 'expired') {
    const l = labels.find((x) => x.id === id)!
    setScan({ imageUrl: l.imageUrl, fields: l.fields, result: checkLabel(l.fields, recommended, today), source: 'Offline sample label' })
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    setBusy(true)
    try {
      const img = await downscaleImage(file, 1024)
      const out = await withTimeout((signal) => readLabelRemote(img.dataUrl, recommended, signal), () => null as LabelFields | null, {
        forceFallback: r.input.offline,
        timeoutMs: GEMINI_STEP_TIMEOUT_MS,
      })
      setScan({
        imageUrl: img.dataUrl,
        fields: out.value,
        result: checkLabel(out.value, recommended, today),
        fallbackReason: out.status === 'fallback' ? out.fallbackReason : undefined,
        source: out.status === 'fallback' ? 'Fallback used' : 'Gemini Vision',
      })
    } catch {
      setScan(null)
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const v = scan ? VERDICT[scan.result.verdict] : null

  return (
    <section className="glass fade-up p-4 sm:p-5" aria-labelledby="label-h">
      <h2 id="label-h" className="mb-1 flex items-center gap-2 text-lg font-bold">
        <ShieldCheck className="size-5 text-emerald" aria-hidden /> Scan the product label
      </h2>
      <p className="mb-3 text-sm text-ink-muted">
        Fake-chemical guard. Photograph the bottle or sachet before you pay.
        {recommended.length > 0 ? <> Recommended: <span className="font-semibold text-ink">{recommended.join(' or ')}</span>.</> : ' No chemical is recommended yet, so any label is checked for expiry and NAFDAC number only.'}
      </p>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className="tap inline-flex items-center justify-center gap-2 rounded-xl bg-emerald px-3 text-sm font-bold text-slate-botanical disabled:opacity-60">
          <Camera className="size-4" aria-hidden /> {busy ? 'Reading label…' : 'Photograph label'}
        </button>
        <button type="button" onClick={() => pickSample('good')} className="tap glass inline-flex items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold">
          <ScanLine className="size-4 text-emerald" aria-hidden /> Sample: good label
        </button>
        <button type="button" data-demo="label-expired" onClick={() => pickSample('expired')} className="tap glass inline-flex items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold">
          <ScanLine className="size-4 text-gold" aria-hidden /> Sample: expired label
        </button>
      </div>
      <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} aria-label="Product label photo" />

      {scan && v && (
        <div className="mt-4 grid gap-3 sm:grid-cols-[160px_1fr]">
          <img src={scan.imageUrl} alt="Scanned product label" className="mx-auto w-40 rounded-xl border border-emerald/20 object-contain sm:w-full" />
          <div className="min-w-0">
            <div className={`mb-2 flex items-center gap-2 rounded-xl border p-3 font-bold ${v.cls}`} role="status">
              <v.Icon className="size-5 shrink-0" aria-hidden /> {v.text}
            </div>
            {scan.result.reasons.length > 0 && (
              <ul className="mb-2 list-disc pl-5 text-sm">
                {scan.result.reasons.map((x) => <li key={x}>{x}</li>)}
              </ul>
            )}
            {scan.fields && (
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm">
                {FIELD_LABELS.map(([k, label]) => (
                  <div key={k} className="contents">
                    <dt className="text-ink-muted">{label}</dt>
                    <dd className="naira min-w-0 break-words">{scan.fields?.[k] || <span className="text-critical">not printed</span>}</dd>
                  </div>
                ))}
              </dl>
            )}
            <p className="mt-2 text-xs">
              Source:{' '}
              {scan.fallbackReason ? (
                <span className="rounded-full bg-gold/15 px-2 py-0.5 font-semibold text-gold">Fallback used</span>
              ) : (
                <span className="text-ink-muted">{scan.source}</span>
              )}
              {scan.fallbackReason && <span className="ml-1 text-ink-muted">{scan.fallbackReason}</span>}
            </p>
            {scan.result.verdict === 'unreadable' && <p className="mt-1 text-sm text-ink-muted">Retake in daylight, hold the label flat and fill the frame.</p>}
          </div>
        </div>
      )}
      <p className="mt-3 rounded-xl border border-gold/30 bg-gold/5 p-2 text-sm text-gold">{scan?.result.scratchCodeTip ?? 'Use the scratch-code authentication on the pack if it has one.'}</p>
    </section>
  )
}
