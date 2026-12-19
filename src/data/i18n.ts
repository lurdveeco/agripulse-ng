/**
 * UI labels in the 5 languages. Short labels only; plans and lessons carry
 * their own translations. Igbo is AI translated. Yorùbá, Hausa and Igbo should be checked by a native speaker.
 */
export type Lang = 'en' | 'pcm' | 'yo' | 'ha' | 'ig'

export const LANGS: { id: Lang; label: string; speech: string }[] = [
  { id: 'en', label: 'EN', speech: 'en-NG' },
  { id: 'pcm', label: 'Pidgin', speech: 'en-NG' },
  { id: 'yo', label: 'Yorùbá', speech: 'yo-NG' },
  { id: 'ha', label: 'Hausa', speech: 'ha-NG' },
  { id: 'ig', label: 'Igbo', speech: 'ig-NG' },
]

const STRINGS = {
  tagline: {
    en: 'Autonomous Crop Health & Farm Wealth Agent',
    pcm: 'Autonomous Crop Health & Farm Wealth Agent',
    yo: 'Aṣojú Ìlera Irúgbìn àti Ọrọ̀ Oko',
    ha: 'Wakilin Lafiyar Amfanin Gona da Arzikin Gona',
    ig: 'Onye Enyemaka Ahụike Ihe Ọkụkụ na Akụ Ugbo',
  },
  run: { en: 'Run AgriPulse Agent', pcm: 'Run AgriPulse Agent', yo: 'Bẹ̀rẹ̀ AgriPulse Agent', ha: 'Fara AgriPulse Agent', ig: 'Malite AgriPulse Agent' },
  running: { en: 'Agent working…', pcm: 'Agent dey work…', yo: 'Aṣojú ń ṣiṣẹ́…', ha: 'Wakili yana aiki…', ig: 'Agent na-arụ ọrụ…' },
  farmerInput: { en: 'Farmer input', pcm: 'Wetin you get', yo: 'Ìfitónilétí àgbẹ̀', ha: 'Bayanan manomi', ig: 'Ozi onye ọrụ ugbo' },
  leafPhoto: { en: 'Leaf photo', pcm: 'Leaf picture', yo: 'Fọ́tò ewé', ha: 'Hoton ganye', ig: 'Foto akwụkwọ ihe ọkụkụ' },
  samples: { en: 'Or try a sample', pcm: 'Or try sample', yo: 'Tàbí gbìyànjú àpẹẹrẹ', ha: 'Ko gwada misali', ig: 'Ma ọ bụ nwalee ihe atụ' },
  note: { en: 'Voice or text note', pcm: 'Talk or write wetin you see', yo: 'Ọ̀rọ̀ tàbí ohùn', ha: 'Rubutu ko murya', ig: 'Kwuo ma ọ bụ dee ihe ị hụrụ' },
  crop: { en: 'Crop', pcm: 'Crop', yo: 'Irúgbìn', ha: 'Amfanin gona', ig: 'Ihe ọkụkụ' },
  farmSize: { en: 'Farm size', pcm: 'Farm size', yo: 'Ìwọ̀n oko', ha: 'Girman gona', ig: 'Nha ugbo' },
  location: { en: 'Location', pcm: 'Where your farm dey', yo: 'Ibi tí oko wà', ha: 'Wurin gona', ig: 'Ebe ugbo dị' },
  agentBrain: { en: 'Agent Brain', pcm: 'Agent Brain', yo: 'Agent Brain', ha: 'Agent Brain', ig: 'Agent Brain' },
  replay: { en: 'Replay', pcm: 'Run am again', yo: 'Tún un ṣe', ha: 'Sake kunnawa', ig: 'Megharịa' },
} satisfies Record<string, Record<Lang, string>>

export type StringKey = keyof typeof STRINGS

export function t(key: StringKey, lang: Lang): string {
  return STRINGS[key][lang] ?? STRINGS[key].en
}
