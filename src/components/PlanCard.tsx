import { useMemo, useState } from 'react'
import { Copy, MessageCircle, Square, Volume2 } from 'lucide-react'
import { toPlanInput } from '../agent/derive'
import type { RunResult } from '../agent/runAgent'
import type { Lang } from '../data/i18n'
import { whatsappLink } from '../lib/invoice'
import { buildPlan, planToText } from '../lib/plan'
import { speak, stopSpeaking } from '../utils/speech'

const TABS: { id: Lang; label: string; htmlLang: string }[] = [
  { id: 'en', label: 'English', htmlLang: 'en' },
  { id: 'pcm', label: 'Pidgin', htmlLang: 'pcm' },
  { id: 'yo', label: 'Yorùbá', htmlLang: 'yo' },
  { id: 'ha', label: 'Hausa', htmlLang: 'ha' },
  { id: 'ig', label: 'Igbo', htmlLang: 'ig' },
]

export function PlanCard({ r, uiLang }: { r: RunResult; uiLang: Lang }) {
  const [lang, setLang] = useState<Lang>(uiLang)
  const [msg, setMsg] = useState<string | null>(null)
  const [speaking, setSpeaking] = useState(false)
  const steps = useMemo(() => buildPlan(toPlanInput(r), lang), [r, lang])
  const text = planToText(steps)

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setMsg('Copied. Paste it into WhatsApp.')
    } catch {
      setMsg('Could not copy. Select the text and copy it manually.')
    }
  }

  async function readAloud() {
    if (speaking) {
      stopSpeaking()
      setSpeaking(false)
      return
    }
    const res = await speak(steps.join(' '), lang, () => setSpeaking(false))
    if (res === 'speaking') {
      setSpeaking(true)
      setMsg(null)
    } else setMsg('Voice not available, showing text.')
  }

  return (
    <section className="glass fade-up p-4 sm:p-5" aria-labelledby="plan-h">
      <h2 id="plan-h" className="mb-3 text-lg font-bold">Your plan</h2>
      <div role="tablist" aria-label="Plan language" className="mb-3 grid grid-cols-5 gap-1 rounded-xl bg-black/20 p-1 light:bg-emerald/10">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            data-demo={`plan-tab-${t.id}`}
            aria-selected={lang === t.id}
            onClick={() => {
              stopSpeaking()
              setSpeaking(false)
              setMsg(null)
              setLang(t.id)
            }}
            className={`tap rounded-lg px-1 text-[13px] font-semibold ${lang === t.id ? 'bg-emerald text-slate-botanical' : 'text-ink-muted'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <ol role="tabpanel" lang={TABS.find((t) => t.id === lang)?.htmlLang} className="list-decimal space-y-2 pl-5 text-[15px] leading-relaxed">
        {steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>

      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <button type="button" onClick={copy} className="tap glass inline-flex items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold">
          <Copy className="size-4 text-emerald" aria-hidden /> Copy for WhatsApp
        </button>
        <a href={whatsappLink(text)} target="_blank" rel="noopener noreferrer" className="tap inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-3 text-sm font-bold text-slate-botanical">
          <MessageCircle className="size-4" aria-hidden /> Open WhatsApp
        </a>
        <button type="button" data-demo="read-aloud" onClick={readAloud} aria-pressed={speaking} className="tap glass inline-flex items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold">
          {speaking ? <Square className="size-4 text-critical" aria-hidden /> : <Volume2 className="size-4 text-emerald" aria-hidden />}
          {speaking ? 'Stop' : 'Read aloud'}
        </button>
      </div>
      {msg && <p className="mt-2 text-sm text-gold" role="status">{msg}</p>}
      <p className="mt-2 text-[11px] text-ink-muted">Sample advice. Igbo is AI translated. Yorùbá, Hausa and Igbo text pending native-speaker review.</p>
    </section>
  )
}
