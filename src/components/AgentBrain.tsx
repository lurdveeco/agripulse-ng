import { BrainCircuit, Check, CloudRain, RotateCcw, ShieldAlert, TriangleAlert } from 'lucide-react'
import type { AgentStep, StepStatus } from '../agent/runAgent'
import { clockTime, formatDuration } from '../agent/time'
import { t, type Lang } from '../data/i18n'

interface Props {
  steps: AgentStep[]
  lang: Lang
  canReplay: boolean
  running: boolean
  onReplay: () => void
}

const STATUS: Record<StepStatus, { text: string; cls: string }> = {
  pending: { text: 'Pending', cls: 'bg-white/5 text-ink-muted ring-white/10' },
  running: { text: 'Running…', cls: 'bg-emerald/15 text-emerald ring-emerald/40' },
  completed: { text: 'Completed', cls: 'bg-emerald/15 text-emerald ring-emerald/40' },
  fallback: { text: 'Fallback used', cls: 'bg-gold/15 text-gold ring-gold/50' },
}

function Dot({ status }: { status: StepStatus }) {
  if (status === 'running')
    return (
      <span className="relative grid size-6 place-items-center">
        <span className="absolute inline-flex size-6 animate-ping rounded-full bg-emerald/40" />
        <span className="relative size-3 rounded-full bg-emerald" />
      </span>
    )
  if (status === 'completed')
    return (
      <span className="grid size-6 place-items-center rounded-full bg-emerald text-slate-botanical">
        <Check className="size-4" strokeWidth={3} aria-hidden />
      </span>
    )
  if (status === 'fallback')
    return (
      <span className="grid size-6 place-items-center rounded-full bg-gold text-slate-botanical">
        <TriangleAlert className="size-3.5" strokeWidth={3} aria-hidden />
      </span>
    )
  return <span className="grid size-6 place-items-center"><span className="size-3 rounded-full border-2 border-ink-muted/50" /></span>
}

export function AgentBrain({ steps, lang, canReplay, running, onReplay }: Props) {
  const done = steps.filter((s) => s.status === 'completed' || s.status === 'fallback').length
  return (
    <section className="glass fade-up p-4 sm:p-5" style={{ animationDelay: '80ms' }} aria-labelledby="brain-h">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="brain-h" className="flex items-center gap-2 text-lg font-bold">
          <BrainCircuit className="size-5 text-emerald" aria-hidden />
          {t('agentBrain', lang)}
          <span className="naira text-xs font-medium text-ink-muted">
            {done}/{steps.length}
          </span>
        </h2>
        <button
          type="button"
          onClick={onReplay}
          disabled={!canReplay || running}
          className="tap glass inline-flex items-center gap-1.5 rounded-xl px-3 text-sm font-semibold disabled:opacity-40"
        >
          <RotateCcw className="size-4" aria-hidden />
          {t('replay', lang)}
        </button>
      </div>

      <ol className="relative" aria-live="polite">
        {steps.map((s, i) => {
          const st = STATUS[s.status]
          const last = i === steps.length - 1
          return (
            <li key={s.key} data-step={s.key} className="relative flex gap-3 pb-4 last:pb-0">
              {!last && <span className="absolute top-7 left-3 h-[calc(100%-1.5rem)] w-px bg-emerald/25" aria-hidden />}
              <div className="shrink-0 pt-0.5">
                <Dot status={s.status} />
              </div>
              <div className={`min-w-0 flex-1 ${s.status === 'pending' ? 'opacity-55' : ''}`}>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="naira text-[11px] text-ink-muted">{i + 1}.</span>
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${st.cls}`}>{st.text}</span>
                  {s.branch === 'rain' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2 py-0.5 text-[11px] font-semibold text-gold ring-1 ring-gold/40">
                      <CloudRain className="size-3" aria-hidden /> Branch: re-plan
                    </span>
                  )}
                  {s.branch === 'low-confidence' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-critical/15 px-2 py-0.5 text-[11px] font-semibold text-critical ring-1 ring-critical/40">
                      <ShieldAlert className="size-3" aria-hidden /> Branch: low confidence
                    </span>
                  )}
                  {s.startedAt !== undefined && (
                    <span className="naira ml-auto text-[11px] text-ink-muted">
                      {clockTime(s.startedAt)}
                      {s.durationMs !== undefined && ` · ${formatDuration(s.durationMs)}`}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-ink italic">
                  <span className="not-italic text-ink-muted">Thought: </span>
                  {s.thought}
                </p>
                <code className="mt-1.5 block overflow-x-auto rounded-lg border border-emerald/20 bg-black/25 px-2 py-1.5 font-mono text-[12px] whitespace-pre-wrap break-words text-emerald light:bg-emerald/5">
                  {s.call}
                </code>
                {s.observation && (
                  <p className="mt-1.5 text-[13px] text-ink-muted">
                    <span className="font-semibold text-ink">Observation: </span>
                    {s.observation}
                  </p>
                )}
                {s.fallbackReason && <p className="mt-1 text-[12px] text-gold">Fallback used: {s.fallbackReason}</p>}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
