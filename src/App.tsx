import { useCallback, useEffect, useRef, useState } from 'react'
import { Play, Sprout } from 'lucide-react'
import { initialSteps, runAgent, type AgentStep, type RunHandle, type RunResult } from './agent/runAgent'
import { supabaseConfigured } from './agent/services'
import { AgentBrain } from './components/AgentBrain'
import { CureTabs } from './components/CureTabs'
import { DiagnosisCard } from './components/DiagnosisCard'
import { FarmerInput, type FarmerForm } from './components/FarmerInput'
import { Header, type ServiceMode } from './components/Header'
import { KpiRow } from './components/KpiRow'
import { SprayPlanner } from './components/SprayPlanner'
import { MarketCard } from './components/MarketCard'
import { PlanCard } from './components/PlanCard'
import { LabelGuard } from './components/LabelGuard'
import { Academy } from './components/Academy'
import { RadarCard } from './components/RadarCard'
import { OfficerView } from './components/OfficerView'
import { useReports } from './agent/useReports'
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { BuildLogPage } from './components/BuildLogPage'
import { FeaturePhone } from './components/FeaturePhone'
import { JudgeDemo } from './demo/JudgeDemo'
import { t, type Lang } from './data/i18n'
import { DEFAULT_PLACE_ID } from './data/places'
import { useTripleKey } from './utils/hooks'

const DEFAULT_FORM: FarmerForm = {
  sampleId: 'maize-faw',
  photoDataUrl: null,
  note: '',
  crop: 'Maize',
  farmSize: 1,
  unit: 'acres',
  placeId: DEFAULT_PLACE_ID,
  forceRain: false,
}

export default function App() {
  const [lang, setLang] = useState<Lang>('en')
  const [light, setLight] = useState(false)
  const [form, setForm] = useState<FarmerForm>(DEFAULT_FORM)
  const [offline, setOffline] = useState(false)
  const [steps, setSteps] = useState<AgentStep[]>(initialSteps)
  const [result, setResult] = useState<RunResult | null>(null)
  const [running, setRunning] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const handleRef = useRef<RunHandle | null>(null)
  const [demo, setDemo] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  const startDemo = () => {
    if (location.pathname !== '/') navigate('/')
    window.scrollTo({ top: 0 })
    setDemo(true)
  }

  const mode: ServiceMode = offline ? 'offline' : supabaseConfigured ? 'live' : 'demo'

  const toastTimer = useRef<number | undefined>(undefined)
  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 3500)
  }, [])

  const reports = useReports(showToast, offline)
  const { addFromRun } = reports

  // F3: press D three times to toggle the Offline demo switch
  useTripleKey('d', () => {
    setOffline((o) => {
      showToast(o ? 'Offline demo OFF: live calls enabled' : 'Offline demo ON: every step uses its fallback')
      return !o
    })
  })

  useEffect(() => {
    document.documentElement.lang = lang === 'pcm' ? 'en' : lang
  }, [lang])

  useEffect(() => {
    const page = location.pathname === '/officer' ? 'Extension officer · ' : location.pathname === '/build-log' ? 'How I built this · ' : ''
    document.title = `${page}AgriPulse NG`
  }, [location.pathname])

  const toggleTheme = () => {
    const next = !light
    setLight(next)
    document.documentElement.classList.toggle('light', next)
    document.documentElement.classList.toggle('dark', !next)
  }

  const run = useCallback(async () => {
    if (handleRef.current) handleRef.current.cancelled = true
    const handle: RunHandle = { cancelled: false }
    handleRef.current = handle
    setRunning(true)
    setResult(null)
    if (window.matchMedia('(max-width: 1023px)').matches) {
      document.getElementById('agent-brain')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
    try {
      const farmSize = Number.isFinite(form.farmSize) && form.farmSize > 0 ? form.farmSize : 1
      const r = await runAgent({ ...form, farmSize, offline, lang }, setSteps, handle)
      if (!handle.cancelled && r) {
        setResult(r)
        addFromRun(r)
      }
    } catch (err) {
      // runAgent never throws by design; this is a last-resort guard against a blank screen.
      console.warn('Agent run failed', err)
      showToast('Something went wrong. Showing what we have.')
    } finally {
      if (!handle.cancelled) setRunning(false)
    }
  }, [form, offline, lang, showToast, addFromRun])

  return (
    <div className="min-h-dvh bg-surface text-ink">
      <Header
        lang={lang}
        onLang={setLang}
        mode={mode}
        light={light}
        onTheme={toggleTheme}
        onDemo={startDemo}
        onBuildLog={() => navigate('/build-log')}
        demoRunning={demo}
      />

      <Routes>
        <Route path="/officer" element={<OfficerView api={reports} />} />
        <Route path="/build-log" element={<BuildLogPage />} />
        <Route
          path="*"
          element={
            <>
      <main className="mx-auto grid max-w-7xl gap-4 px-3 pb-28 sm:px-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:pb-12">
        <div className="flex min-w-0 flex-col gap-4">
          <FarmerInput form={form} onChange={(p) => setForm((f) => ({ ...f, ...p }))} lang={lang} running={running} onRun={run} />
          <div id="agent-brain" className="scroll-mt-4">
            <AgentBrain steps={steps} lang={lang} canReplay={result !== null} running={running} onReplay={run} />
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-4" aria-live="polite">
          {result ? (
            <>
              <KpiRow r={result} />
              <DiagnosisCard key={result.report.id} r={result} />
              <CureTabs r={result} />
              {!result.healthy && <LabelGuard key={'label-' + result.report.id} r={result} />}
              <SprayPlanner r={result} />
              <MarketCard key={'market-' + result.report.id} r={result} />
              <PlanCard key={'plan-' + result.report.id} r={result} uiLang={lang} />
              <Academy key={'academy-' + result.report.id} r={result} lang={lang} />
            </>
          ) : (
            <section className="glass grid min-h-64 place-items-center p-6 text-center">
              <div>
                <Sprout className="mx-auto mb-2 size-10 text-emerald" aria-hidden />
                <p className="font-semibold">{running ? 'The agent is working through its tools…' : 'Pick a sample or snap a leaf, then run the agent.'}</p>
                <p className="mt-1 text-sm text-ink-muted">Works offline with sample data. No sign-up, no names or phone numbers.</p>
              </div>
            </section>
          )}
          <RadarCard api={reports} result={result} />
          <FeaturePhone result={result} crop={form.crop} placeId={form.placeId} forceRainOn={form.forceRain} offline={offline} api={reports} />
        </div>
      </main>

      {/* Mobile: sticky bottom Run button */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-emerald/20 bg-surface/90 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <button
          type="button"
          data-demo="run"
          onClick={run}
          disabled={running}
          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald text-base font-bold text-slate-botanical shadow-[0_0_30px_rgba(16,185,129,0.4)] disabled:opacity-70"
        >
          <Play className="size-5" aria-hidden />
          {running ? t('running', lang) : t('run', lang)}
        </button>
      </div>
            </>
          }
        />
      </Routes>

      {demo && <JudgeDemo onClose={() => setDemo(false)} />}

      {toast && (
        <div className={`fixed inset-x-0 z-[60] flex justify-center px-3 ${demo ? 'top-4' : 'bottom-24 lg:bottom-6'}`} role="status">
          <div className="glass rounded-xl bg-surface/95 px-4 py-3 text-sm font-semibold shadow-lg">{toast}</div>
        </div>
      )}
    </div>
  )
}
