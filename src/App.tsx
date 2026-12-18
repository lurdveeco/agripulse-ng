import { useState } from 'react'
import { Leaf, Moon, Sun, CheckCircle2, Sprout } from 'lucide-react'
import { formatNaira, formatNairaSigned, PRICE_LABEL } from './lib/format'

/**
 * Phase 0 shell: proves the design tokens, fonts, icons, light/dark switch
 * and ₦ formatter work. The real header and columns arrive in Phase 2.
 */
const SWATCHES = [
  { name: 'Emerald', hex: '#10B981', cls: 'bg-emerald' },
  { name: 'Forest', hex: '#14532D', cls: 'bg-forest' },
  { name: 'Harvest gold', hex: '#F59E0B', cls: 'bg-gold' },
  { name: 'Critical', hex: '#EF4444', cls: 'bg-critical' },
]

export default function App() {
  const [light, setLight] = useState(false)

  const toggleTheme = () => {
    const next = !light
    setLight(next)
    document.documentElement.classList.toggle('light', next)
    document.documentElement.classList.toggle('dark', !next)
  }

  return (
    <div className="min-h-dvh bg-surface text-ink">
      <header className="header-glow px-4 pt-6 pb-8 sm:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald/15 ring-1 ring-emerald/40">
              <Leaf className="size-6 text-emerald" aria-hidden />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-bold tracking-tight">AgriPulse NG</h1>
              <p className="truncate text-sm text-ink-muted">
                Autonomous Crop Health &amp; Farm Wealth Agent
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="tap glass grid place-items-center rounded-xl"
            aria-label={light ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            {light ? <Moon className="size-5" aria-hidden /> : <Sun className="size-5" aria-hidden />}
          </button>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-4 px-4 pb-16 sm:px-8 lg:grid-cols-2">
        <section className="glass fade-up p-5" style={{ animationDelay: '0ms' }}>
          <h2 className="mb-3 flex items-center gap-2 font-semibold">
            <CheckCircle2 className="size-5 text-emerald" aria-hidden />
            Phase 0 setup check
          </h2>
          <ul className="space-y-2 text-sm text-ink-muted">
            <li>Vite + React + TypeScript + Tailwind running</li>
            <li>Plus Jakarta Sans for UI, JetBrains Mono for numbers</li>
            <li>lucide-react icons, emerald glass cards, reduced-motion respected</li>
            <li>Dark default, light mode via the sun/moon button</li>
          </ul>
        </section>

        <section className="glass fade-up p-5" style={{ animationDelay: '80ms' }}>
          <h2 className="mb-3 font-semibold">Naira formatter (JetBrains Mono)</h2>
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
            <span className="naira text-3xl font-bold text-gold">{formatNaira(18500)}</span>
            <span className="naira text-2xl font-semibold text-emerald">
              {formatNairaSigned(190000)}
            </span>
            <span className="naira text-xl">{formatNaira(310000)}</span>
          </div>
          <p className="mt-2 text-xs text-ink-muted">Sample values · {PRICE_LABEL}</p>
        </section>

        <section className="glass fade-up p-5 lg:col-span-2" style={{ animationDelay: '160ms' }}>
          <h2 className="mb-3 flex items-center gap-2 font-semibold">
            <Sprout className="size-5 text-emerald" aria-hidden />
            Accent palette
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SWATCHES.map((s) => (
              <div key={s.name} className="flex items-center gap-3">
                <span className={`size-10 shrink-0 rounded-lg ${s.cls}`} aria-hidden />
                <div className="min-w-0 text-sm">
                  <div className="font-medium">{s.name}</div>
                  <div className="font-mono text-xs text-ink-muted">{s.hex}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}
