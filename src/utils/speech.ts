/** Read text aloud with speechSynthesis, using a matching voice if one exists. */
import type { Lang } from '../data/i18n'

export type SpeakResult = 'speaking' | 'no-voice' | 'unsupported'

const VOICE_PREFIX: Record<Lang, string[]> = {
  en: ['en-NG', 'en-GB', 'en'],
  pcm: ['en-NG', 'pcm', 'en-GB', 'en'],
  yo: ['yo'],
  ha: ['ha'],
  ig: ['ig'],
}

function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  const synth = window.speechSynthesis
  const now = synth.getVoices()
  if (now.length) return Promise.resolve(now)
  return new Promise((resolve) => {
    const done = () => resolve(synth.getVoices())
    synth.addEventListener('voiceschanged', done, { once: true })
    setTimeout(done, 1200)
  })
}

export async function speak(text: string, lang: Lang, onEnd?: () => void): Promise<SpeakResult> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return 'unsupported'
  const voices = await loadVoices()
  let voice: SpeechSynthesisVoice | undefined
  for (const p of VOICE_PREFIX[lang]) {
    voice = voices.find((v) => v.lang.toLowerCase().startsWith(p.toLowerCase()))
    if (voice) break
  }
  if (!voice) return 'no-voice'
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.voice = voice
  u.lang = voice.lang
  u.rate = 0.95
  u.onend = () => onEnd?.()
  u.onerror = () => onEnd?.()
  window.speechSynthesis.speak(u)
  return 'speaking'
}

export function stopSpeaking() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
}
