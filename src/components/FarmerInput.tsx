import { useRef, useState } from 'react'
import { Camera, CloudRain, ImagePlus, Mic, MicOff, Play } from 'lucide-react'
import { CROPS, type Crop } from '../data/crops'
import { LANGS, t, type Lang } from '../data/i18n'
import { KWARA_LGAS, OUTSIDE_KWARA } from '../data/places'
import { SAMPLES, svgToDataUrl, type SampleId } from '../data/samples'
import type { FarmUnit } from '../lib/dose'
import { downscaleImage } from '../utils/image'

export interface FarmerForm {
  sampleId: SampleId | null
  photoDataUrl: string | null
  photoSize?: { w: number; h: number }
  note: string
  crop: Crop
  farmSize: number
  unit: FarmUnit
  placeId: string
  forceRain: boolean
}

interface Props {
  form: FarmerForm
  onChange: (patch: Partial<FarmerForm>) => void
  lang: Lang
  running: boolean
  onRun: () => void
}

type SpeechRec = {
  lang: string
  interimResults: boolean
  continuous: boolean
  start: () => void
  stop: () => void
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}

function getRecognition(): (new () => SpeechRec) | null {
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

const field = 'tap w-full rounded-xl border border-emerald/25 bg-black/10 px-3 text-[16px] text-ink light:bg-white/70 focus:outline-none focus:ring-2 focus:ring-emerald/60'

export function FarmerInput({ form, onChange, lang, running, onRun }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [listening, setListening] = useState(false)
  const [micMsg, setMicMsg] = useState<string | null>(null)
  const recRef = useRef<SpeechRec | null>(null)

  const preview = form.sampleId ? svgToDataUrl(SAMPLES.find((s) => s.id === form.sampleId)!.svg) : form.photoDataUrl

  async function handleFile(file: File | undefined) {
    if (!file) return
    setPhotoError(null)
    // Windows often gives no type for .jfif/.heic files, so trust the extension too and let the decoder decide.
    const looksLikeImage = file.type.startsWith('image/') || /\.(jpe?g|jfif|pjpeg|pjp|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name)
    if (!looksLikeImage) {
      setPhotoError('That file is not an image. Please choose a photo (JPG, PNG or WebP).')
      return
    }
    try {
      const { dataUrl, w, h } = await downscaleImage(file, 1024)
      onChange({ photoDataUrl: dataUrl, photoSize: { w, h }, sampleId: null })
    } catch {
      setPhotoError(
        /\.(heic|heif)$/i.test(file.name) || /heic|heif/i.test(file.type)
          ? 'This browser cannot open HEIC (iPhone) photos. Please save it as JPG, or take the photo with "Take photo".'
          : 'Could not read that photo. Try another one (JPG, PNG or WebP).',
      )
    }
  }

  function toggleMic() {
    if (listening) {
      recRef.current?.stop()
      return
    }
    const Rec = getRecognition()
    if (!Rec) {
      setMicMsg('Voice typing is not supported in this browser. Please type your note instead.')
      return
    }
    const rec = new Rec()
    rec.lang = LANGS.find((l) => l.id === lang)?.speech ?? 'en-NG'
    rec.interimResults = false
    rec.continuous = false
    rec.onresult = (e) => {
      const text = Array.from(e.results)
        .map((r) => r[0]?.transcript ?? '')
        .join(' ')
        .trim()
      if (text) onChange({ note: (form.note ? `${form.note} ` : '') + text })
    }
    rec.onerror = (e) => {
      setMicMsg(
        e.error === 'language-not-supported'
          ? `Voice typing in ${LANGS.find((l) => l.id === lang)?.label} is not available here. Please type your note.`
          : e.error === 'not-allowed'
            ? 'Microphone permission was blocked. You can type your note instead.'
            : 'Could not hear that. Please try again or type your note.',
      )
    }
    rec.onend = () => setListening(false)
    try {
      rec.start()
      recRef.current = rec
      setListening(true)
      setMicMsg(null)
    } catch {
      setMicMsg('Voice typing could not start. Please type your note instead.')
    }
  }

  return (
    <section className="glass fade-up p-4 sm:p-5" aria-labelledby="farmer-input-h">
      <h2 id="farmer-input-h" className="mb-3 text-lg font-bold">
        {t('farmerInput', lang)}
      </h2>

      {/* Photo */}
      <p className="mb-1.5 text-sm font-semibold">{t('leafPhoto', lang)}</p>
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          void handleFile(e.dataTransfer.files?.[0])
        }}
        role="button"
        tabIndex={0}
        aria-label="Choose a leaf photo"
        onClick={() => fileRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            fileRef.current?.click()
          }
        }}
        className={`relative grid min-h-36 cursor-pointer place-items-center overflow-hidden rounded-xl border-2 border-dashed p-3 text-center transition-colors ${
          dragOver ? 'border-emerald bg-emerald/10' : 'border-emerald/30'
        }`}
      >
        {preview ? (
          <img src={preview} alt="Leaf preview" className="max-h-48 w-auto rounded-lg object-contain" />
        ) : (
          <div className="text-sm text-ink-muted">
            <ImagePlus className="mx-auto mb-1 size-7 text-emerald" aria-hidden />
            Drag a leaf photo here, or tap to choose
          </div>
        )}
      </div>
      <div className="mt-2 flex gap-2">
        <button type="button" className="tap glass inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold" onClick={() => cameraRef.current?.click()}>
          <Camera className="size-4 text-emerald" aria-hidden /> Take photo
        </button>
        <button type="button" className="tap glass inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold" onClick={() => fileRef.current?.click()}>
          <ImagePlus className="size-4 text-emerald" aria-hidden /> Choose photo
        </button>
        {/* capture opens the camera only, so the gallery picker is a separate input without it */}
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          tabIndex={-1}
          aria-label="Take leaf photo"
          onChange={(e) => {
            void handleFile(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="sr-only"
          aria-label="Leaf photo"
          onChange={(e) => {
            void handleFile(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </div>
      {photoError && <p className="mt-1.5 text-sm text-critical">{photoError}</p>}

      {/* Samples */}
      <p className="mt-4 mb-1.5 text-sm font-semibold">{t('samples', lang)}</p>
      <div className="grid grid-cols-3 gap-2">
        {SAMPLES.map((s) => {
          const active = form.sampleId === s.id
          return (
            <button
              key={s.id}
              type="button"
              data-demo={`sample-${s.id}`}
              onClick={() => onChange({ sampleId: s.id, crop: s.crop, photoDataUrl: null, photoSize: undefined })}
              aria-pressed={active}
              className={`tap flex flex-col items-center gap-1 rounded-xl border p-1.5 text-center text-[11px] leading-tight font-semibold transition ${
                active ? 'border-emerald bg-emerald/15 ring-2 ring-emerald/50' : 'border-emerald/20 hover:border-emerald/50'
              }`}
            >
              <img src={svgToDataUrl(s.svg)} alt="" className="aspect-square w-full rounded-lg" />
              <span>{s.label}</span>
            </button>
          )
        })}
      </div>

      {/* Note */}
      <label htmlFor="note" className="mt-4 mb-1.5 block text-sm font-semibold">
        {t('note', lang)}
      </label>
      <div className="flex gap-2">
        <textarea
          id="note"
          rows={2}
          value={form.note}
          onChange={(e) => onChange({ note: e.target.value })}
          placeholder="e.g. Holes in the leaves since last week"
          className={`${field} min-h-[44px] py-2.5`}
        />
        <button
          type="button"
          onClick={toggleMic}
          aria-label={listening ? 'Stop voice note' : 'Start voice note'}
          aria-pressed={listening}
          className={`tap grid shrink-0 place-items-center rounded-xl ${listening ? 'bg-critical text-white' : 'glass text-emerald'}`}
        >
          {listening ? <MicOff className="size-5" aria-hidden /> : <Mic className="size-5" aria-hidden />}
        </button>
      </div>
      {micMsg && <p className="mt-1.5 text-sm text-gold">{micMsg}</p>}

      {/* Crop, farm size */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="col-span-2 sm:col-span-1">
          <label htmlFor="crop" className="mb-1.5 block text-sm font-semibold">
            {t('crop', lang)}
          </label>
          <select id="crop" value={form.crop} onChange={(e) => onChange({ crop: e.target.value as Crop })} className={field}>
            {CROPS.map((c) => (
              <option key={c} value={c} className="bg-surface">
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <label htmlFor="farm-size" className="mb-1.5 block text-sm font-semibold">
            {t('farmSize', lang)}
          </label>
          <div className="flex gap-2">
            <input
              id="farm-size"
              type="number"
              inputMode="decimal"
              min={0.1}
              step={0.1}
              value={Number.isFinite(form.farmSize) ? form.farmSize : ''}
              onChange={(e) => onChange({ farmSize: e.target.value === '' ? Number.NaN : Number(e.target.value) })}
              className={`${field} naira min-w-0`}
            />
            <select aria-label="Farm size unit" value={form.unit} onChange={(e) => onChange({ unit: e.target.value as FarmUnit })} className={`${field} w-auto`}>
              <option value="plots" className="bg-surface">plots</option>
              <option value="acres" className="bg-surface">acres</option>
              <option value="hectares" className="bg-surface">hectares</option>
            </select>
          </div>
        </div>
      </div>

      {/* Location */}
      <label htmlFor="place" className="mt-4 mb-1.5 block text-sm font-semibold">
        {t('location', lang)}
      </label>
      <select id="place" value={form.placeId} onChange={(e) => onChange({ placeId: e.target.value })} className={field}>
        <optgroup label="Kwara LGAs">
          {KWARA_LGAS.map((p) => (
            <option key={p.id} value={p.id} className="bg-surface">
              {p.name}
            </option>
          ))}
        </optgroup>
        <optgroup label="Outside Kwara">
          {OUTSIDE_KWARA.map((p) => (
            <option key={p.id} value={p.id} className="bg-surface">
              {p.name}
            </option>
          ))}
        </optgroup>
      </select>

      {/* Demo control */}
      <label className="tap mt-4 flex cursor-pointer items-center gap-3 rounded-xl border border-gold/30 bg-gold/5 px-3 text-sm">
        <input type="checkbox" data-demo="force-rain" checked={form.forceRain} onChange={(e) => onChange({ forceRain: e.target.checked })} className="size-5 accent-[#F59E0B]" />
        <CloudRain className="size-4 text-gold" aria-hidden />
        <span>Demo: force rain in the next 3 h</span>
      </label>

      <button
        type="button"
        data-demo="run"
        onClick={onRun}
        disabled={running}
        className="mt-4 hidden min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald text-base font-bold text-slate-botanical shadow-[0_0_30px_rgba(16,185,129,0.4)] transition hover:brightness-110 disabled:opacity-70 lg:flex"
      >
        <Play className="size-5" aria-hidden />
        {running ? t('running', lang) : t('run', lang)}
      </button>
    </section>
  )
}
