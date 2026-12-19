import { useState } from 'react'
import { Copy, Delete, MessageSquareText, Phone, PhoneOff, Smartphone } from 'lucide-react'
import type { RunResult } from '../agent/runAgent'
import { sellingHubs } from '../agent/runAgent'
import { toPlanInput } from '../agent/derive'
import { fetchForecast } from '../agent/services'
import type { ReportsApi } from '../agent/useReports'
import { lagosNowLocal } from '../agent/time'
import { CROP_ECONOMICS, DEFAULT_BAGS_TO_SELL, type Crop } from '../data/crops'
import { DEFAULT_PLACE_ID, placeById } from '../data/places'
import { bestMarket } from '../lib/market'
import { forceRain, seasonalForecast } from '../lib/openMeteo'
import { SMS_MAX } from '../lib/sms'
import { planSpray } from '../lib/sprayWindow'
import { MAIN_MENU, marketScreen, planSms, REPORT_CHOICES, REPORT_MENU, reportScreen, sprayFacts, sprayScreen, USSD_CODE } from '../lib/ussd'
import { withTimeout } from '../lib/withTimeout'

type Screen = 'dial' | 'menu' | 'report' | 'result'

interface Props {
  result: RunResult | null
  crop: Crop
  placeId: string
  forceRainOn: boolean
  offline: boolean
  api: ReportsApi
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#']

/** Spec 10: feature-phone mode. A USSD menu on *347*24# and the plan as one SMS. */
export function FeaturePhone({ result, crop, placeId, forceRainOn, offline, api }: Props) {
  const [screen, setScreen] = useState<Screen>('dial')
  const [text, setText] = useState('')
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  const place = placeById(placeId)
  const kwaraPlace = place.state === 'Kwara' ? place : placeById(DEFAULT_PLACE_ID)
  const sms = result ? planSms(toPlanInput(result)) : null

  function show(next: Screen, body: string) {
    setScreen(next)
    setText(body)
    setTyped('')
  }

  async function spray() {
    setBusy(true)
    show('result', 'Checking the weather...')
    // Same decision as the app: reuse this run's forecast for this place, or fetch it now (8 s timeout, labelled fallback).
    if (result && result.place.id === place.id) {
      const saved = result.money.delayRecommended ? result.money.timingSaved : undefined
      show('result', sprayScreen(sprayFacts(place.name, result.forecast, result.plan, saved, result.healthy ? 'healthy' : result.lowConfidence ? 'unclear' : undefined)))
    } else {
      const nowLocal = lagosNowLocal()
      const out = await withTimeout((signal) => fetchForecast(place.lat, place.lon, signal), () => seasonalForecast(nowLocal), { forceFallback: offline })
      const f = forceRainOn ? forceRain(out.value) : out.value
      show('result', sprayScreen(sprayFacts(place.name, f, planSpray(f.hours, f.nowIndex))))
    }
    setBusy(false)
  }

  function market() {
    const c = (result?.sample?.crop ?? result?.input.crop ?? crop) as Crop
    const farmgate = CROP_ECONOMICS[c].farmgatePerBag
    show('result', marketScreen(c, farmgate, bestMarket(farmgate, sellingHubs(place, c), DEFAULT_BAGS_TO_SELL)))
  }

  async function report(key: string) {
    const choice = REPORT_CHOICES.find((c) => c.key === key)
    if (!choice) return show('report', `Invalid choice.\n${REPORT_MENU}`)
    setBusy(true)
    show('result', 'Sending report...')
    const sent = await api.simulate({ sampleId: choice.sampleId, placeId: kwaraPlace.id })
    show('result', reportScreen(sent.id ?? 'sent', sent.disease, sent.lga, sent.saved))
    setBusy(false)
  }

  function send() {
    if (busy) return
    const v = typed.trim()
    if (screen === 'dial') {
      if (v === USSD_CODE) show('menu', MAIN_MENU)
      else show('dial', `Unknown code. Dial ${USSD_CODE}`)
      return
    }
    if (screen === 'menu') {
      if (v === '1') return show('report', REPORT_MENU)
      if (v === '2') return void spray()
      if (v === '3') return market()
      if (v === '0') return hangUp()
      return show('menu', `Invalid choice.\n${MAIN_MENU}`)
    }
    if (screen === 'report') {
      if (v === '0') return show('menu', MAIN_MENU)
      return void report(v)
    }
    // result screen: 0 goes back to the menu
    show('menu', MAIN_MENU)
  }

  function hangUp() {
    setScreen('dial')
    setText('')
    setTyped('')
  }

  async function copySms() {
    if (!sms) return
    try {
      await navigator.clipboard.writeText(sms)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard blocked; the text is on screen */
    }
  }

  const key = 'tap grid place-items-center rounded-lg bg-[#2a3430] text-base font-semibold text-[#e7efe9] active:bg-[#3a4641]'

  return (
    <section className="glass fade-up p-4 sm:p-5" aria-labelledby="phone-h">
      <h2 id="phone-h" className="mb-1 flex items-center gap-2 text-lg font-bold">
        <Smartphone className="size-5 text-emerald" aria-hidden /> Feature-phone mode
      </h2>
      <p className="mb-3 text-sm text-ink-muted">
        No smartphone or data? Dial <span className="naira text-ink">{USSD_CODE}</span> on any phone. Sample USSD code for this prototype.
      </p>

      <div className="grid gap-4 sm:grid-cols-[minmax(0,240px)_1fr]">
        {/* Phone mockup */}
        <div className="mx-auto w-full max-w-[240px] rounded-[2rem] border-4 border-[#1c2421] bg-[#121816] p-3 shadow-[0_10px_30px_rgba(0,0,0,0.45)]">
          <div className="mb-3 min-h-[188px] rounded-lg bg-[#b8c9a3] p-2 font-mono text-[12px] leading-snug text-[#17210f]" aria-live="polite">
            <p className="mb-1 flex justify-between text-[10px] opacity-70">
              <span>AgriTel</span>
              <span>{screen === 'dial' ? 'Ready' : 'USSD'}</span>
            </p>
            {text && <pre className="font-mono whitespace-pre-wrap">{text}</pre>}
            {screen !== 'result' || !busy ? (
              <p className="mt-1 border-t border-[#17210f]/30 pt-1">
                {screen === 'dial' && !text ? 'Dial: ' : '> '}
                <span className="font-bold">{typed}</span>
                <span className="animate-pulse">_</span>
              </p>
            ) : null}
          </div>

          <div className="mb-2 grid grid-cols-3 gap-1.5">
            <button type="button" onClick={send} disabled={busy} className="tap grid place-items-center rounded-lg bg-emerald/80 text-slate-botanical disabled:opacity-50" aria-label={screen === 'dial' ? 'Call' : 'Send'}>
              <Phone className="size-5" aria-hidden />
            </button>
            <button type="button" onClick={() => setTyped((t) => t.slice(0, -1))} className={key} aria-label="Delete last digit">
              <Delete className="size-5" aria-hidden />
            </button>
            <button type="button" onClick={hangUp} className="tap grid place-items-center rounded-lg bg-critical/80 text-white" aria-label="Hang up">
              <PhoneOff className="size-5" aria-hidden />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {KEYS.map((k) => (
              <button key={k} type="button" onClick={() => setTyped((t) => (t.length < 12 ? t + k : t))} className={key} aria-label={`Key ${k}`}>
                {k}
              </button>
            ))}
          </div>
          {screen === 'dial' && (
            <button type="button" onClick={() => setTyped(USSD_CODE)} className="tap mt-2 w-full rounded-lg text-xs text-[#9fb3a8] underline">
              Type {USSD_CODE} for me
            </button>
          )}
        </div>

        {/* One-SMS plan */}
        <div className="min-w-0">
          <h3 className="mb-1 flex items-center gap-1.5 font-bold">
            <MessageSquareText className="size-4 text-emerald" aria-hidden /> The plan as one SMS
          </h3>
          {sms ? (
            <>
              <p className="naira rounded-xl border border-emerald/20 bg-black/20 p-3 text-[13px] break-words light:bg-emerald/5">{sms}</p>
              <p className="naira mt-1 text-xs text-ink-muted">
                {sms.length}/{SMS_MAX} characters · plain letters (tone marks dropped so it fits one SMS)
              </p>
              <button type="button" onClick={copySms} className="tap glass mt-2 inline-flex items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold">
                <Copy className="size-4 text-emerald" aria-hidden /> {copied ? 'Copied' : 'Copy SMS'}
              </button>
            </>
          ) : (
            <p className="text-sm text-ink-muted">Run the agent to get the plan compressed to one SMS of 160 characters or fewer.</p>
          )}
          <p className="mt-3 text-xs text-ink-muted">
            Menu: 1 Report sick crop · 2 Spray weather today (the same decision as the app, from the live forecast) · 3 Market prices. Reports go to the
            radar and the LGA desk. No phone number is stored.
          </p>
        </div>
      </div>
    </section>
  )
}
