import { useEffect, useMemo, useRef, useState } from 'react'
import { Award, CheckCircle2, ChevronLeft, ChevronRight, GraduationCap, XCircle } from 'lucide-react'
import type { RunResult } from '../agent/runAgent'
import { ACADEMY_UI, ALL_LESSON_IDS, QUIZ, SAFE_SPRAY, SCOUT_W, SPOT_EARLY, SPOT_GENERIC } from '../data/academy'
import type { Lang } from '../data/i18n'
import { prefersReducedMotion } from '../agent/time'

const KEY = 'agripulse.academy'
export const BADGE_NAME = 'Certified Crop Scout · Level 1'

interface Progress {
  done: string[]
  badge: boolean
}

function load(): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? '') as Progress
    return { done: Array.isArray(p.done) ? p.done : [], badge: Boolean(p.badge) }
  } catch {
    return { done: [], badge: false }
  }
}

function save(p: Progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p))
  } catch {
    /* storage blocked: progress lasts for this visit only */
  }
}

/** Per-question option order, so the right answer isn't always in the same place. */
const ORDERS = [[0, 1, 2], [1, 2, 0], [2, 0, 1]]

export function Academy({ r, lang }: { r: RunResult; lang: Lang }) {
  const lessons = useMemo(() => [SPOT_EARLY[r.diagnosis.disease] ?? SPOT_GENERIC, SCOUT_W, SAFE_SPRAY], [r.diagnosis.disease])
  const [progress, setProgress] = useState<Progress>(load)
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<(number | null)[]>(() => QUIZ.map(() => null))
  const [checked, setChecked] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)

  const markDone = (id: string) =>
    setProgress((p) => {
      if (p.done.includes(id)) return p
      const next = { ...p, done: [...p.done, id] }
      save(next)
      return next
    })

  // Mark the visible card as read, and track which card is showing (swipe or buttons).
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            const i = Number((e.target as HTMLElement).dataset.index)
            setIndex(i)
            markDone(lessons[i].id)
          }
        }
      },
      { root: el, threshold: 0.6 },
    )
    el.querySelectorAll('[data-index]').forEach((c) => io.observe(c))
    return () => io.disconnect()
  }, [lessons])

  const go = (i: number) => {
    const el = scroller.current
    const card = el?.querySelector<HTMLElement>(`[data-index="${i}"]`)
    const first = el?.querySelector<HTMLElement>('[data-index="0"]')
    if (el && card && first) el.scrollTo({ left: card.offsetLeft - first.offsetLeft, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }

  const score = answers.filter((a, i) => a === QUIZ[i].answer).length
  const passed = checked && score === QUIZ.length

  function check() {
    setChecked(true)
    if (answers.every((a, i) => a === QUIZ[i].answer)) {
      setProgress((p) => {
        const next = { ...p, badge: true }
        save(next)
        return next
      })
    }
  }

  const doneCount = ALL_LESSON_IDS.filter((id) => progress.done.includes(id)).length
  const ui = (k: keyof typeof ACADEMY_UI) => ACADEMY_UI[k][lang]

  return (
    <section className="glass fade-up p-4 sm:p-5" aria-labelledby="academy-h" lang={lang === 'pcm' ? 'en' : lang}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="academy-h" className="flex items-center gap-2 text-lg font-bold">
          <GraduationCap className="size-5 text-emerald" aria-hidden /> {ui('title')}
        </h2>
        {progress.badge && (
          <span className="inline-flex items-center gap-1 rounded-full border border-gold/50 bg-gold/10 px-3 py-1 text-xs font-bold text-gold shadow-[0_0_18px_rgba(245,158,11,0.35)]">
            <Award className="size-4" aria-hidden /> {BADGE_NAME}
          </span>
        )}
      </div>

      <div className="mb-3">
        <div className="mb-1 flex justify-between text-xs text-ink-muted">
          <span>{ui('progress')}</span>
          <span className="naira">{doneCount}/{ALL_LESSON_IDS.length} {ui('lessons')}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-black/20 light:bg-black/10" role="progressbar" aria-valuemin={0} aria-valuemax={ALL_LESSON_IDS.length} aria-valuenow={doneCount}>
          <div className="h-full rounded-full bg-emerald transition-[width] duration-500" style={{ width: `${(doneCount / ALL_LESSON_IDS.length) * 100}%` }} />
        </div>
      </div>

      <div ref={scroller} className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-2 [scrollbar-width:none]" aria-roledescription="carousel">
        {lessons.map((l, i) => (
          <article key={l.id} data-index={i} className="w-full shrink-0 snap-center rounded-xl border border-emerald/20 bg-emerald/5 p-4" aria-roledescription="slide" aria-label={`${i + 1} / ${lessons.length}`}>
            <p className="naira mb-1 text-xs text-ink-muted">{i + 1}/{lessons.length}</p>
            <h3 className="mb-2 font-bold">{l.title[lang]}</h3>
            <p className="text-[15px] leading-relaxed">{l.body[lang]}</p>
          </article>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between">
        <button type="button" onClick={() => go(Math.max(0, index - 1))} disabled={index === 0} aria-label="Previous lesson" className="tap grid place-items-center rounded-xl disabled:opacity-30">
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <div className="flex gap-2" aria-hidden>
          {lessons.map((l, i) => <span key={l.id} className={`size-2 rounded-full ${i === index ? 'bg-emerald' : 'bg-emerald/25'}`} />)}
        </div>
        <button type="button" onClick={() => go(Math.min(lessons.length - 1, index + 1))} disabled={index === lessons.length - 1} aria-label="Next lesson" data-demo="lesson-next" className="tap grid place-items-center rounded-xl disabled:opacity-30">
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>

      {lang === 'ig' && <p className="mt-1 text-[11px] text-ink-muted" lang="en">Igbo is AI translated, pending native-speaker review.</p>}

      <h3 className="mt-4 mb-2 font-bold">{ui('quiz')}</h3>
      <ol className="space-y-3">
        {QUIZ.map((q, qi) => (
          <li key={qi}>
            <fieldset>
              <legend className="mb-1 text-sm font-semibold">{qi + 1}. {q.q[lang]}</legend>
              <div className="grid gap-1">
                {(ORDERS[qi % ORDERS.length]).map((oi) => {
                  const o = q.options[oi]
                  const chosen = answers[qi] === oi
                  const right = checked && oi === q.answer
                  const wrong = checked && chosen && oi !== q.answer
                  return (
                    <label key={oi} className={`tap flex cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm ${right ? 'border-emerald bg-emerald/10' : wrong ? 'border-critical bg-critical/10' : chosen ? 'border-emerald/60' : 'border-emerald/15'}`}>
                      <input
                        type="radio"
                        name={`quiz-${qi}`}
                        data-demo={oi === q.answer ? 'quiz-right' : undefined}
                        checked={chosen}
                        onChange={() => {
                          setChecked(false)
                          setAnswers((a) => a.map((x, i) => (i === qi ? oi : x)))
                        }}
                        className="size-4 accent-emerald"
                      />
                      <span className="min-w-0 flex-1">{o[lang]}</span>
                      {right && <CheckCircle2 className="size-4 text-emerald" aria-label="correct" />}
                      {wrong && <XCircle className="size-4 text-critical" aria-label="wrong" />}
                    </label>
                  )
                })}
              </div>
            </fieldset>
          </li>
        ))}
      </ol>
      <button type="button" data-demo="quiz-check" onClick={check} disabled={answers.some((a) => a === null)} className="tap mt-3 w-full rounded-xl bg-emerald px-3 text-sm font-bold text-slate-botanical disabled:opacity-50">
        {ui('check')}
      </button>
      {checked && (
        <p role="status" className={`mt-2 text-sm font-semibold ${passed ? 'text-gold' : 'text-ink-muted'}`}>
          {passed ? (
            <span className="inline-flex items-center gap-1"><Award className="size-4" aria-hidden /> {ui('passed')} {BADGE_NAME}</span>
          ) : (
            <>{score}/{QUIZ.length}. {ui('retry')}</>
          )}
        </p>
      )}
      <p className="mt-2 text-[11px] text-ink-muted">Sample lessons. Progress and badge are stored on this device only.</p>
    </section>
  )
}
