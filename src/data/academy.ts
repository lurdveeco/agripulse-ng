/**
 * Farmer Academy content in 5 languages. SAMPLE teaching content.
 * Igbo is AI translated. Yorùbá, Hausa and Igbo should be checked by a native speaker.
 */
import type { Lang } from './i18n'

export interface Lesson {
  id: string
  title: Record<Lang, string>
  body: Record<Lang, string>
}

export const SPOT_EARLY: Record<string, Lesson> = {
  'Fall Armyworm': {
    id: 'spot-faw',
    title: {
      en: 'Spot Fall Armyworm early',
      pcm: 'How to catch Armyworm early',
      yo: 'Bí a ṣe ń rí Armyworm ní kùtùkùtù',
      ha: 'Gano tsutsar Armyworm da wuri',
      ig: 'Otu esi achọpụta Fall Armyworm n’oge',
    },
    body: {
      en: 'Check the funnel of young maize every week. Look for pale windowpane patches, ragged holes and sawdust-like droppings. The caterpillar has an upside-down Y on its head. Act while the larvae are small.',
      pcm: 'Check the funnel of small maize every week. Look for white patch like window, leaf wey get hole, and dirt wey be like sawdust. The worm get upside-down Y for im head. Act quick while the worm still small.',
      yo: 'Máa yẹ ọ̀fun àgbàdo kékeré wò lọ́sọ̀ọ̀sẹ̀. Wo àbàwọ́n funfun bí fèrèsé, ihò lára ewé, àti ìgbẹ́ kòkòrò tó dà bí ìyẹ̀fun igi. Kòkòrò náà ní àmì Y tó dojú dé ní orí rẹ̀. Gbé ìgbésẹ̀ nígbà tí wọ́n ṣì kéré.',
      ha: 'Duba toho na ƙananan masara kowane mako. Nemi faci farare kamar taga, ramuka a ganye, da kashin tsutsa mai kama da garin katako. Tsutsar tana da alamar Y a juye a kanta. Ɗauki mataki tun suna ƙanana.',
      ig: 'Lelee etiti akwụkwọ ọka na-eto eto kwa izu. Chọọ ntụpọ na-acha ọcha dị ka windo, oghere n’akwụkwọ, na nsị ahụhụ yiri ntụ osisi. Ahụhụ ahụ nwere akara Y tụgharịrị ala n’isi ya. Mee ihe ngwa ngwa mgbe ahụhụ ndị ahụ ka dị obere.',
    },
  },
  'Cassava Mosaic Disease': {
    id: 'spot-cmd',
    title: {
      en: 'Spot Cassava Mosaic early',
      pcm: 'How to catch Cassava Mosaic early',
      yo: 'Bí a ṣe ń rí àrùn Mosaic ẹ̀gẹ́ ní kùtùkùtù',
      ha: 'Gano cutar Mosaic ta rogo da wuri',
      ig: 'Otu esi achọpụta Mosaic akpụ n’oge',
    },
    body: {
      en: 'Look at the youngest leaves. Yellow-green patches, twisted or narrow leaflets and stunted plants mean mosaic. Check under the leaves for tiny whiteflies. Remove sick plants early so whiteflies cannot spread it.',
      pcm: 'Look the youngest leaf them. Yellow and green patch, leaf wey twist or narrow, and plant wey no grow well na mosaic. Check under the leaf for small white fly. Pull sick plant comot early so whitefly no go spread am.',
      yo: 'Wo àwọn ewé tó kéré jù. Àbàwọ́n ofeefee àti ewé, ewé tó yí tàbí tó tínrín, àti igi tí kò dàgbà dáadáa túmọ̀ sí àrùn Mosaic. Yẹ abẹ́ ewé wò fún àwọn kòkòrò funfun kékeré. Fa igi tó ń ṣàìsàn tu ní kùtùkùtù kí kòkòrò funfun má bàa tàn án ká.',
      ha: 'Duba ganyaye mafi ƙanƙanta. Faci rawaya da kore, ganye mai murɗewa ko siriri, da shukar da ba ta girma ba alamun Mosaic ne. Duba ƙarƙashin ganye don ƙananan ƙudaje farare. Cire shuka mai cuta da wuri don kada ƙudajen su yaɗa ta.',
      ig: 'Lelee akwụkwọ ndị kacha dị ọhụrụ. Ntụpọ odo odo na akwụkwọ ndụ, akwụkwọ gbagọrọ agbagọ ma ọ bụ dị warara, na osisi na-etoghị nke ọma na-egosi Mosaic. Lelee okpuru akwụkwọ maka obere ijiji ọcha. Hopụ osisi na-arịa ọrịa n’oge ka ijiji ọcha ghara igbasa ya.',
    },
  },
  'Early Blight': {
    id: 'spot-eb',
    title: {
      en: 'Spot Early Blight early',
      pcm: 'How to catch Early Blight early',
      yo: 'Bí a ṣe ń rí àrùn Early Blight ní kùtùkùtù',
      ha: 'Gano cutar Early Blight da wuri',
      ig: 'Otu esi achọpụta Early Blight n’oge',
    },
    body: {
      en: 'Check the oldest, lowest leaves first. Brown spots with rings like a target and a yellow halo mean early blight. Remove those leaves, keep the leaves dry and do not water from above.',
      pcm: 'Check the old leaf for down first. Brown spot wey get ring like target with yellow round am na early blight. Comot those leaf, make the leaf dey dry, no pour water from top.',
      yo: 'Kọ́kọ́ yẹ àwọn ewé àgbà tó wà nísàlẹ̀ wò. Àbàwọ́n àwọ̀ ilẹ̀ tó ní òrùka bí àfojúsùn pẹ̀lú àyíká ofeefee túmọ̀ sí Early Blight. Já àwọn ewé náà kúrò, jẹ́ kí ewé gbẹ, má ṣe bomi rin láti òkè.',
      ha: 'Fara duba tsofaffin ganyaye na ƙasa. Tabo mai launin ruwan ƙasa mai zobba kamar abin harbi da da’ira rawaya alamar Early Blight ne. Cire waɗannan ganyaye, a bar ganye su bushe, kada a yi ban ruwa ta sama.',
      ig: 'Buru ụzọ lelee akwụkwọ ochie ndị dị n’ala. Ntụpọ aja aja nwere mgbanaka dị ka ebe a na-agba akụ, nke odo odo gbara gburugburu, na-egosi Early Blight. Wepụ akwụkwọ ndị ahụ, mee ka akwụkwọ kpọọ nkụ, agbala ha mmiri site n’elu.',
    },
  },
}

export const SPOT_GENERIC: Lesson = {
  id: 'spot-generic',
  title: {
    en: 'Take a clear leaf photo',
    pcm: 'How to snap clear leaf picture',
    yo: 'Bí a ṣe ń ya fọ́tò ewé tó ṣe kedere',
    ha: 'Yadda ake ɗaukar hoton ganye mai kyau',
    ig: 'Otu esi ese foto akwụkwọ doro anya',
  },
  body: {
    en: 'Check your crop every week: the top and underside of leaves, the stem and the soil. For a diagnosis, photograph one leaf in daylight, filling the frame, with no flash.',
    pcm: 'Check your farm every week: top and under the leaf, the stem and the ground. For diagnosis, snap one leaf for daylight, make e full the picture, no flash.',
    yo: 'Máa yẹ irúgbìn rẹ wò lọ́sọ̀ọ̀sẹ̀: òkè àti abẹ́ ewé, igi rẹ̀ àti ilẹ̀. Fún àyẹ̀wò, ya fọ́tò ewé kan ní ojúmọmọ, kí ó kún fọ́tò náà, láìlo iná fọ́tò.',
    ha: 'Duba amfaninka kowane mako: saman ganye da ƙarƙashinsa, kara da ƙasa. Don bincike, ɗauki hoton ganye ɗaya da hasken rana, ya cika hoton, ba tare da fitila ba.',
    ig: 'Lelee ihe ọkụkụ gị kwa izu: elu na okpuru akwụkwọ, osisi ya na ala. Maka nyocha, see foto otu akwụkwọ n’ìhè ụbọchị, mee ka o juo foto ahụ, ejila ọkụ foto.',
  },
}

export const SCOUT_W: Lesson = {
  id: 'scout-w',
  title: {
    en: 'Scout 20 plants in a W',
    pcm: 'Check 20 plants for W shape',
    yo: 'Yẹ igi 20 wò ní ìlà W',
    ha: 'Duba shuka 20 a siffar W',
    ig: 'Lelee osisi 20 n’ụdị W',
  },
  body: {
    en: 'Walk across the field in a W shape. Stop at 5 points and check 4 plants at each: 20 plants. Count how many are damaged. If more than 2 of the 20 show fresh damage, act and report it.',
    pcm: 'Waka cross the farm like W. Stop for 5 places, check 4 plants for each place: 20 plants. Count how many don spoil. If pass 2 out of 20 get fresh damage, act and report am.',
    yo: 'Rìn kọjá oko ní ìlà bí lẹ́tà W. Dúró ní ibi 5, kí o yẹ igi 4 wò ní ibì kọ̀ọ̀kan: igi 20. Ka iye tó ti bàjẹ́. Bí ó bá ju 2 nínú 20 lọ tó ní ìbàjẹ́ tuntun, gbé ìgbésẹ̀ kí o sì fi tó wọn létí.',
    ha: 'Yi tafiya a gona a siffar harafin W. Tsaya a wurare 5, ka duba shuka 4 a kowane wuri: shuka 20. Ƙirga nawa suka lalace. Idan fiye da 2 cikin 20 suna da sabuwar lalacewa, ɗauki mataki ka kai rahoto.',
    ig: 'Jee ije n’ugbo n’ụdị mkpụrụedemede W. Kwụsị n’ebe 5, lelee osisi 4 n’ebe ọ bụla: osisi 20. Gụọ ole mebiri emebi. Ọ bụrụ na ihe karịrị 2 n’ime 20 nwere mmebi ọhụrụ, mee ihe ma kpesaa ya.',
  },
}

export const SAFE_SPRAY: Lesson = {
  id: 'safe-spray',
  title: {
    en: 'Spray safely',
    pcm: 'Spray without wahala',
    yo: 'Fọ́n oògùn láìléwu',
    ha: 'Fesa magani lafiya',
    ig: 'Fesaa ọgwụ n’enweghị ihe egwu',
  },
  body: {
    en: 'Wear gloves, a mask, long sleeves and boots. Spray in the calm early morning with the wind behind you, never before rain. Do not eat or smoke while spraying. Wash your hands and clothes after. Never reuse empty containers.',
    pcm: 'Wear glove, mask, long sleeve and boot. Spray for early morning when breeze calm, make breeze dey your back, no spray before rain. No chop or smoke while you dey spray. Wash hand and cloth after. No use empty container for anything again.',
    yo: 'Wọ ìbọ̀wọ́, ìbòmú, aṣọ apá gígùn àti bàtà orúnkún. Fọ́n ní òwúrọ̀ kùtùkùtù nígbà tí afẹ́fẹ́ bá rọlẹ̀, kí afẹ́fẹ́ wà lẹ́yìn rẹ, má ṣe fọ́n kí òjò tó rọ̀. Má ṣe jẹun tàbí mu sìgá nígbà tí o bá ń fọ́n. Fọ ọwọ́ àti aṣọ rẹ lẹ́yìn náà. Má ṣe lo agolo òfìfo fún nǹkan mìíràn.',
    ha: 'Saka safar hannu, takunkumi, riga mai dogon hannu da takalmin roba. Ka fesa da sassafe lokacin da iska ta lafa, iska tana bayanka, kada ka fesa kafin ruwan sama. Kada ka ci abinci ko sha taba yayin feshi. Wanke hannu da tufafi bayan haka. Kada ka sake amfani da kwalin magani maras komai.',
    ig: 'Yiri uwe aka, ihe mkpuchi ihu, uwe ogologo aka na akpụkpọ ụkwụ bootu. Fesaa ọgwụ n’isi ụtụtụ mgbe ikuku dara jụụ, ka ikuku si gị n’azụ, afesala ya tupu mmiri ezoo. Erila nri ma ọ bụ ṅụọ sịga mgbe ị na-efesa ọgwụ. Saa aka na uwe gị mgbe i mechara. Ejila karama ọgwụ tọgbọrọ chakoo eme ihe ọzọ.',
  },
}

export interface QuizQuestion {
  q: Record<Lang, string>
  options: Record<Lang, string>[]
  answer: number
}

export const QUIZ: QuizQuestion[] = [
  {
    q: {
      en: 'How many plants do you check when scouting?',
      pcm: 'How many plants you go check when you dey scout?',
      yo: 'Igi mélòó ni o máa yẹ̀ wò nígbà àyẹ̀wò oko?',
      ha: 'Shuka nawa za ka duba yayin binciken gona?',
      ig: 'Osisi ole ka ị ga-elele mgbe ị na-enyocha ugbo?',
    },
    options: [
      { en: '5', pcm: '5', yo: '5', ha: '5', ig: '5' },
      { en: '20, in a W pattern', pcm: '20, for W shape', yo: '20, ní ìlà W', ha: '20, a siffar W', ig: '20, n’ụdị W' },
      { en: 'Only the first one', pcm: 'Only the first one', yo: 'Èyí àkọ́kọ́ nìkan', ha: 'Na farko kawai', ig: 'Naanị nke mbụ' },
    ],
    answer: 1,
  },
  {
    q: {
      en: 'When is it safest to spray?',
      pcm: 'When be the safest time to spray?',
      yo: 'Ìgbà wo ló dára jù láti fọ́n oògùn?',
      ha: 'Wane lokaci ne mafi aminci don feshi?',
      ig: 'Kedu oge kacha mma ịfesa ọgwụ?',
    },
    options: [
      { en: 'Hot midday', pcm: 'Hot afternoon', yo: 'Ọ̀sán gangan tó gbóná', ha: 'Tsakar rana mai zafi', ig: 'Ehihie mgbe anwụ na-achasi ike' },
      { en: 'Calm early morning, no rain for 3 hours', pcm: 'Early morning wey breeze calm, no rain for 3 hours', yo: 'Òwúrọ̀ kùtùkùtù tí afẹ́fẹ́ rọlẹ̀, kò sí òjò fún wákàtí 3', ha: 'Sassafe da iska ta lafa, babu ruwan sama na awa 3', ig: 'Isi ụtụtụ mgbe ikuku dara jụụ, mmiri agaghị ezo ruo awa 3' },
      { en: 'Just before rain', pcm: 'Just before rain fall', yo: 'Kí òjò tó rọ̀ díẹ̀', ha: 'Kafin ruwan sama ya sauka', ig: 'Obere oge tupu mmiri ezoo' },
    ],
    answer: 1,
  },
  {
    q: {
      en: 'What do you do with an empty chemical container?',
      pcm: 'Wetin you go do with empty chemical container?',
      yo: 'Kí ni o máa ṣe pẹ̀lú agolo oògùn òfìfo?',
      ha: 'Me za ka yi da kwalin magani maras komai?',
      ig: 'Gịnị ka ị ga-eme karama ọgwụ tọgbọrọ chakoo?',
    },
    options: [
      { en: 'Store drinking water in it', pcm: 'Keep drinking water inside', yo: 'Fi omi mímu sínú rẹ̀', ha: 'Ajiye ruwan sha a ciki', ig: 'Debe mmiri ọṅụṅụ n’ime ya' },
      { en: 'Rinse 3 times, puncture it, never reuse', pcm: 'Rinse am 3 times, make hole for am, no use am again', yo: 'Fọ̀ ọ́ lẹ́ẹ̀mẹta, dá ihò sí i, má ṣe tún un lò', ha: 'Wanke sau 3, huda shi, kada ka sake amfani da shi', ig: 'Sachaa ya ugboro 3, gbapuo ya oghere, ejila ya eme ihe ọzọ' },
      { en: 'Sell it at the market', pcm: 'Sell am for market', yo: 'Tà á ní ọjà', ha: 'Sayar da shi a kasuwa', ig: 'Ree ya n’ahịa' },
    ],
    answer: 1,
  },
]

/** All lessons that count towards skill progress. */
export const ALL_LESSON_IDS = [...Object.values(SPOT_EARLY).map((l) => l.id), SPOT_GENERIC.id, SCOUT_W.id, SAFE_SPRAY.id]

export const ACADEMY_UI: Record<string, Record<Lang, string>> = {
  title: { en: 'Farmer Academy', pcm: 'Farmer Academy', yo: 'Ilé-ẹ̀kọ́ Àgbẹ̀', ha: 'Makarantar Manoma', ig: 'Ụlọ Akwụkwọ Ndị Ọrụ Ugbo' },
  progress: { en: 'Skill progress', pcm: 'Skill progress', yo: 'Ìlọsíwájú ọgbọ́n', ha: 'Ci gaban fasaha', ig: 'Ọganihu nka' },
  lessons: { en: 'lessons done', pcm: 'lessons don finish', yo: 'ẹ̀kọ́ tí o ti parí', ha: 'darussan da aka kammala', ig: 'ihe ọmụmụ i mechara' },
  quiz: { en: 'Quick quiz', pcm: 'Small quiz', yo: 'Ìdánwò kékeré', ha: 'Gajeren gwaji', ig: 'Obere ule' },
  check: { en: 'Check answers', pcm: 'Check answer', yo: 'Ṣàyẹ̀wò ìdáhùn', ha: 'Duba amsoshi', ig: 'Lelee azịza' },
  passed: { en: 'You passed!', pcm: 'You pass!', yo: 'O yege!', ha: 'Ka ci jarrabawa!', ig: 'Ị gafere!' },
  retry: { en: 'Not yet. Read the cards and try again.', pcm: 'Never reach. Read the cards and try again.', yo: 'Kò tíì tó. Ka àwọn káàdì náà kí o tún gbìyànjú.', ha: 'Bai kai ba tukuna. Karanta katunan ka sake gwadawa.', ig: 'Ị gafebeghị. Gụọ kaadị ndị ahụ wee nwaa ọzọ.' },
}
