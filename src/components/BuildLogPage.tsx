import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, BookOpen, CheckCircle2, Copy, FlaskConical, Target, XCircle } from 'lucide-react'
import buildLogRaw from '../data/buildLog.json'
import templateRow from '../data/buildLog.template.json'
import evalRaw from '../data/evalResults.json'
import evalTemplate from '../data/evalResults.template.json'
import testResults from '../data/testResults.json'
import { accuracy, cleanEval, cleanLog, testBadge, toMarkdown, type BuildLogEntry } from '../lib/buildLog'
import { PhoneQr } from './PhoneQr'

const FIELDS: { key: keyof BuildLogEntry; label: string }[] = [
  { key: 'prompt_to_agent', label: 'Prompt to the agent' },
  { key: 'what_agent_did', label: 'What the agent did' },
  { key: 'how_i_checked', label: 'How I checked' },
  { key: 'what_i_fixed_or_decided', label: 'What I fixed or decided' },
]

/** Spec 12: the build log page. It shows only what Itiola writes into the JSON files; nothing is pre-filled. */
export function BuildLogPage() {
  const entries = cleanLog(buildLogRaw)
  const evals = cleanEval(evalRaw)
  const tests = testBadge(testResults)
  const acc = accuracy(evals)
  const [copied, setCopied] = useState<string | null>(null)

  async function copy() {
    const text = toMarkdown(entries, testResults, evals)
    try {
      await navigator.clipboard.writeText(text)
      setCopied('Copied. Paste it into your README or submission form.')
    } catch {
      setCopied('Copy is blocked in this browser. Select the text on this page instead.')
    }
  }

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-4 px-3 pb-12 sm:px-6">
      <Link to="/" className="tap inline-flex w-fit items-center gap-2 rounded-xl px-1 text-sm font-semibold text-emerald">
        <ArrowLeft className="size-4" aria-hidden /> Back to the farmer app
      </Link>

      <section className="glass fade-up p-4 sm:p-5" aria-labelledby="buildlog-h">
        <h2 id="buildlog-h" className="flex items-center gap-2 text-xl font-extrabold">
          <BookOpen className="size-5 text-emerald" aria-hidden /> How I built this with AI agents
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Built solo at the Kwara AI Summit hackathon, with an AI coding agent. Each row says what I asked, what it did, and how I checked it.
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          <span
            className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-xs font-bold ring-1 ${tests.ok ? 'bg-emerald/15 text-emerald ring-emerald/40' : 'bg-gold/15 text-gold ring-gold/40'}`}
            title={tests.ran && testResults.ran_at ? `Ran ${testResults.ran_at}` : undefined}
          >
            <FlaskConical className="size-4" aria-hidden /> Unit tests: <span className="naira">{tests.label}</span>
          </span>
          <span className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-xs font-bold ring-1 ${acc.pct === null ? 'bg-black/20 text-ink-muted ring-emerald/20' : 'bg-emerald/15 text-emerald ring-emerald/40'}`}>
            <Target className="size-4" aria-hidden /> Accuracy check:{' '}
            <span className="naira">{acc.pct === null ? 'not run yet' : `${acc.correct}/${acc.total} (${acc.pct}%)`}</span>
          </span>
        </div>

        <button type="button" onClick={copy} className="tap glass mt-3 inline-flex items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold">
          <Copy className="size-4 text-emerald" aria-hidden /> Copy build log
        </button>
        {copied && <p className="mt-2 text-sm text-ink-muted" role="status">{copied}</p>}
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="log-h">
        <h3 id="log-h" className="text-lg font-bold">Build log <span className="naira text-sm font-normal text-ink-muted">({entries.length})</span></h3>
        {entries.length === 0 && (
          <p className="glass p-4 text-sm text-ink-muted">
            No entries yet. Add one object per step to <code className="naira">src/data/buildLog.json</code>, using the template row below.
          </p>
        )}
        {entries.map((e, i) => <LogCard key={`${e.time}-${i}`} e={e} />)}
        {entries.length === 0 && <LogCard e={templateRow} template />}
      </section>

      <section className="glass p-4 sm:p-5" aria-labelledby="eval-h">
        <h3 id="eval-h" className="mb-1 text-lg font-bold">Accuracy check</h3>
        <p className="mb-3 text-sm text-ink-muted">
          Labelled leaf photos (PlantVillage, iCassava, Wikimedia Commons and one of my own) sent through the app's own prompt and checks, from <code className="naira">src/data/evalResults.json</code>.
          {evals.length === 0 && ' None yet; the greyed row shows the format.'}
        </p>
        <div className="overflow-x-auto rounded-xl border border-emerald/15">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="bg-emerald/10 text-xs text-ink-muted">
              <tr>
                <th className="p-2 font-semibold">Image</th>
                <th className="p-2 font-semibold">Expected</th>
                <th className="p-2 font-semibold">Agent answer</th>
                <th className="p-2 font-semibold">Correct?</th>
                <th className="p-2 font-semibold">Confidence</th>
              </tr>
            </thead>
            <tbody>
              {(evals.length ? evals : [evalTemplate]).map((r, i) => (
                <tr key={`${r.image}-${i}`} className={`border-t border-emerald/10 ${evals.length ? '' : 'opacity-50'}`}>
                  <td className="naira p-2 break-all">{r.image}{evals.length === 0 && ' (template)'}</td>
                  <td className="p-2">{r.expected}</td>
                  <td className="p-2">{r.agent_answer}</td>
                  <td className="p-2">
                    {r.correct ? (
                      <span className="inline-flex items-center gap-1 text-emerald"><CheckCircle2 className="size-4" aria-hidden /> Yes</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-critical"><XCircle className="size-4" aria-hidden /> No</span>
                    )}
                  </td>
                  <td className="naira p-2">{r.confidence}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <PhoneQr />
    </main>
  )
}

function LogCard({ e, template = false }: { e: BuildLogEntry; template?: boolean }) {
  return (
    <article className={`glass p-4 ${template ? 'border-dashed opacity-60' : ''}`}>
      <p className="naira mb-2 text-xs text-gold">
        {e.time}
        {template && ' · template row (not a real entry)'}
      </p>
      <dl className="grid gap-2 text-sm sm:grid-cols-[180px_1fr]">
        {FIELDS.map((f) => (
          <div key={f.key} className="contents">
            <dt className="font-semibold text-ink-muted">{f.label}</dt>
            <dd className="min-w-0 break-words">{e[f.key]}</dd>
          </div>
        ))}
      </dl>
    </article>
  )
}
