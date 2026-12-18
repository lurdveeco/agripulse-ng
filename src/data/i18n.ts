/**
 * UI labels in the 4 languages. Short labels only; plans and lessons carry
 * their own translations. Yorùbá and Hausa should be checked by a native speaker.
 */
export type Lang = 'en' | 'pcm' | 'yo' | 'ha'

export const LANGS: { id: Lang; label: string; speech: string }[] = [
  { id: 'en', label: 'EN', speech: 'en-NG' },
  { id: 'pcm', label: 'Pidgin', speech: 'en-NG' },
  { id: 'yo', label: 'Yorùbá', speech: 'yo-NG' },
  { id: 'ha', label: 'Hausa', speech: 'ha-NG' },
]

const STRINGS = {
  tagline: {
    en: 'Autonomous Crop Health & Farm Wealth Agent',
    pcm: 'Autonomous Crop Health & Farm Wealth Agent',
    yo: 'Aṣojú Ìlera Irúgbìn àti Ọrọ̀ Oko',
    ha: 'Wakilin Lafiyar Amfanin Gona da Arzikin Gona',
  },
  run: { en: 'Run AgriPulse Agent', pcm: 'Run AgriPulse Agent', yo: 'Bẹ̀rẹ̀ AgriPulse Agent', ha: 'Fara AgriPulse Agent' },
  running: { en: 'Agent working…', pcm: 'Agent dey work…', yo: 'Aṣojú ń ṣiṣẹ́…', ha: 'Wakili yana aiki…' },
  farmerInput: { en: 'Farmer input', pcm: 'Wetin you get', yo: 'Ìfitónilétí àgbẹ̀', ha: 'Bayanan manomi' },
  leafPhoto: { en: 'Leaf photo', pcm: 'Leaf picture', yo: 'Fọ́tò ewé', ha: 'Hoton ganye' },
  samples: { en: 'Or try a sample', pcm: 'Or try sample', yo: 'Tàbí gbìyànjú àpẹẹrẹ', ha: 'Ko gwada misali' },
  note: { en: 'Voice or text note', pcm: 'Talk or write wetin you see', yo: 'Ọ̀rọ̀ tàbí ohùn', ha: 'Rubutu ko murya' },
  crop: { en: 'Crop', pcm: 'Crop', yo: 'Irúgbìn', ha: 'Amfanin gona' },
  farmSize: { en: 'Farm size', pcm: 'Farm size', yo: 'Ìwọ̀n oko', ha: 'Girman gona' },
  location: { en: 'Location', pcm: 'Where your farm dey', yo: 'Ibi tí oko wà', ha: 'Wurin gona' },
  agentBrain: { en: 'Agent Brain', pcm: 'Agent Brain', yo: 'Agent Brain', ha: 'Agent Brain' },
  replay: { en: 'Replay', pcm: 'Run am again', yo: 'Tún un ṣe', ha: 'Sake kunnawa' },
} satisfies Record<string, Record<Lang, string>>

export type StringKey = keyof typeof STRINGS

export function t(key: StringKey, lang: Lang): string {
  return STRINGS[key][lang] ?? STRINGS[key].en
}
