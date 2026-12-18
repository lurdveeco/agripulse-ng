import { BookOpen, Leaf, Moon, Play, Sun } from 'lucide-react'
import { LANGS, t, type Lang } from '../data/i18n'

export type ServiceMode = 'live' | 'demo' | 'offline'

interface Props {
  lang: Lang
  onLang: (l: Lang) => void
  mode: ServiceMode
  light: boolean
  onTheme: () => void
  onDemo: () => void
  onBuildLog: () => void
  demoRunning: boolean
}

const PILL: Record<ServiceMode, { text: string; cls: string }> = {
  live: { text: 'Live: Gemini + Supabase', cls: 'bg-emerald/15 text-emerald ring-emerald/40' },
  demo: { text: 'Demo mode', cls: 'bg-gold/15 text-gold ring-gold/40' },
  offline: { text: 'Offline demo', cls: 'bg-gold/15 text-gold ring-gold/40' },
}

export function Header({ lang, onLang, mode, light, onTheme, onDemo, onBuildLog, demoRunning }: Props) {
  const pill = PILL[mode]
  return (
    <header className="header-glow px-4 pt-5 pb-6 sm:px-6">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald/15 ring-1 ring-emerald/40 shadow-[0_0_24px_rgba(16,185,129,0.35)]">
            <Leaf className="size-6 text-emerald" aria-hidden />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold tracking-tight">AgriPulse NG</h1>
            <p className="text-sm text-ink-muted">{t('tagline', lang)}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold ring-1 ${pill.cls}`}
            role="status"
          >
            <span className="size-2 rounded-full bg-current" aria-hidden />
            {pill.text}
          </span>

          <label className="sr-only" htmlFor="ui-lang">
            Language
          </label>
          <select
            id="ui-lang"
            value={lang}
            onChange={(e) => onLang(e.target.value as Lang)}
            className="tap glass rounded-xl px-2 text-sm text-ink"
          >
            {LANGS.map((l) => (
              <option key={l.id} value={l.id} className="bg-surface">
                {l.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onBuildLog}
            className="tap glass inline-flex items-center gap-1.5 rounded-xl px-3 text-sm"
            aria-label="How I built this"
          >
            <BookOpen className="size-4" aria-hidden />
            <span className="hidden sm:inline">How I built this</span>
          </button>

          <button
            type="button"
            onClick={onDemo}
            disabled={demoRunning}
            className="tap inline-flex items-center gap-1.5 rounded-xl bg-gold px-3 text-sm font-bold text-slate-botanical shadow-[0_0_20px_rgba(245,158,11,0.35)] transition hover:brightness-110 disabled:opacity-60"
          >
            <Play className="size-4" aria-hidden />
            <span>60-sec Judge Demo</span>
          </button>

          <button
            type="button"
            onClick={onTheme}
            className="tap glass grid place-items-center rounded-xl"
            aria-label={light ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            {light ? <Moon className="size-5" aria-hidden /> : <Sun className="size-5" aria-hidden />}
          </button>
        </div>
      </div>
    </header>
  )
}
