// Accuracy check: sends the labelled photos in eval/photos.json straight to Gemini with the
// app's own prompt, schema, request builder, parser and validateDiagnosis, then writes
// src/data/evalResults.json. It never calls analyze-farm, so no reports reach the public radar.
//
//   node scripts/eval.mjs --fetch                 download the public photos to eval/photos/
//   node scripts/eval.mjs --env <path to .env>    run the check (reads GEMINI_API_KEY, GEMINI_MODEL)
//
// Each photo is asked once, with no retries. A failed or rejected answer counts as wrong.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'

const PHOTOS = 'eval/photos'
const list = JSON.parse(readFileSync('eval/photos.json', 'utf8'))
const UA = { headers: { 'User-Agent': 'leaf-eval-script/1.0' } }

/** Accepted names per label. Only true synonyms of the same disease or pest. */
const ACCEPT = {
  'Northern Leaf Blight': /northern (corn |maize )?leaf blight|turcicum/i,
  'Common Rust': /common (corn |maize )?rust|^(maize|corn) rust|puccinia sorghi/i,
  'Gray Leaf Spot': /gr[ae]y leaf spot/i,
  'Early Blight': /early blight/i,
  'Late Blight': /late blight/i,
  'Fall Armyworm': /fall armyworm/i,
  'Cassava Mosaic Disease': /mosaic/i,
  'Cassava Brown Streak Disease': /brown streak/i,
  'Cassava Bacterial Blight': /bacterial (leaf )?blight|xanthomonas/i,
}
const isCorrect = (expected, d) =>
  expected === 'Healthy' ? d.healthy === true : d.healthy === false && ACCEPT[expected].test(d.disease)

async function getJson(url) {
  const r = await fetch(url, UA)
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`)
  return r.json()
}

async function fetchPhotos() {
  mkdirSync(PHOTOS, { recursive: true })
  const base = 'https://api.github.com/repos/spMohanty/PlantVillage-Dataset/contents/raw/color/'
  const folders = {}
  for (const p of list.filter((x) => x.folder))
    folders[p.folder] ??= getJson(base + encodeURIComponent(p.folder)).then((fs) =>
      fs.filter((f) => /\.jpe?g$/i.test(f.name)).sort((a, b) => (a.name < b.name ? -1 : 1)),
    )
  // iCassava 2019 test split, in dataset order. The true class is in each original file name (test-cmd-12.jpg).
  const IC = 'dpdl-benchmark/cassava'
  const ic = list.some((p) => p.icassava)
    ? (await getJson(`https://datasets-server.huggingface.co/rows?dataset=${IC}&config=default&split=test&offset=0&length=100`)).rows
    : []
  await Promise.all(
    list.map(async (p) => {
      if (p.local || existsSync(`${PHOTOS}/${p.file}`)) return
      let url
      if (p.folder) {
        const f = (await folders[p.folder])[p.pick]
        p.source = f.html_url
        url = f.download_url
      } else if (p.icassava) {
        const x = ic.filter((q) => q.row['image/filename'].includes(`test-${p.icassava}-`))[p.pick]
        if (!x) throw new Error(`No ${p.icassava} photo ${p.pick} in the first 100 rows`)
        p.source = `https://huggingface.co/datasets/${IC} test row ${x.row_idx} (${x.row['image/filename'].replace(/^b'|'$/g, '')})`
        url = x.row.image.src
      } else {
        const q = new URLSearchParams({ action: 'query', format: 'json', titles: p.commons, prop: 'imageinfo', iiprop: 'url', iiurlwidth: '960' })
        const info = Object.values((await getJson(`https://commons.wikimedia.org/w/api.php?${q}`)).query.pages)[0].imageinfo[0]
        p.source = info.descriptionurl
        url = info.thumburl
      }
      const r = await fetch(url, UA)
      if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`)
      writeFileSync(`${PHOTOS}/${p.file}`, Buffer.from(await r.arrayBuffer()))
    }),
  )
  writeFileSync('eval/photos.json', JSON.stringify(list, null, 2) + '\n')
}

async function run(envPath) {
  const env = Object.fromEntries(
    readFileSync(envPath, 'utf8').split(/\r?\n/).filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]),
  )
  const model = env.GEMINI_MODEL
  const missing = list.filter((p) => !existsSync(`${PHOTOS}/${p.file}`))
  if (missing.length) throw new Error(`Missing photos: ${missing.map((p) => p.file).join(', ')}`)
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
  try {
    const g = await vite.ssrLoadModule('/src/lib/gemini.ts')
    const { validateDiagnosis } = await vite.ssrLoadModule('/src/lib/validateDiagnosis.ts')
    const ask = async (p) => {
      const prompt = g.diagnosisPrompt({ crop: p.crop, lga: 'Ilorin West', state: 'Kwara' })
      const image = { mimeType: 'image/jpeg', base64: readFileSync(`${PHOTOS}/${p.file}`).toString('base64') }
      const t0 = Date.now()
      let d
      let error
      let tokens
      try {
        const r = await fetch(g.geminiUrl(model), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
          body: JSON.stringify(g.buildGeminiRequest(prompt, image, g.DIAGNOSIS_SCHEMA, model)),
          signal: AbortSignal.timeout(25_000), // same limit as the Edge Function
        })
        if (!r.ok) throw new Error(`Gemini HTTP ${r.status}`)
        const reply = await r.json()
        tokens = reply.usageMetadata
        const v = validateDiagnosis(g.parseGeminiJson(reply), 'gemini')
        d = v.diagnosis
        if (!v.ok) error = v.errors.join('; ')
      } catch (e) {
        d = validateDiagnosis(null).diagnosis
        error = e.message
      }
      const row = { image: p.file, expected: p.expected, agent_answer: d.disease, correct: !error && isCorrect(p.expected, d), confidence: d.confidence }
      console.log(`${row.correct ? 'OK ' : 'NO '} ${p.file} | ${p.expected} | ${d.disease} (${d.pathogen}) | ${d.confidence}% | ${((Date.now() - t0) / 1000).toFixed(1)} s${error ? ` | ${error}` : ''}`)
      return { row, raw: { image: p.file, ms: Date.now() - t0, error, tokens, diagnosis: d }, crop: p.crop }
    }
    const out = []
    for (let i = 0; i < list.length; i += 3) {
      const t = Date.now()
      out.push(...(await Promise.all(list.slice(i, i + 3).map(ask))))
      // Stay under 15 requests a minute, so a rate limit is not counted as a wrong diagnosis.
      if (i + 3 < list.length) await new Promise((r) => setTimeout(r, Math.max(0, 12_500 - (Date.now() - t))))
    }
    writeFileSync('src/data/evalResults.json', JSON.stringify(out.map((o) => o.row), null, 2) + '\n')
    writeFileSync('eval/raw-answers.json', JSON.stringify({ model, ran_at: new Date().toISOString(), answers: out.map((o) => o.raw) }, null, 2) + '\n')
    const score = (xs) => `${xs.filter((o) => o.row.correct).length}/${xs.length}`
    console.log(`${score(out)} correct with ${model}`)
    for (const c of new Set(out.map((o) => o.crop))) console.log(`  ${c}: ${score(out.filter((o) => o.crop === c))}`)
    const used = out.map((o) => o.raw.tokens).filter(Boolean)
    const avg = (f) => Math.round(used.reduce((a, u) => a + f(u), 0) / used.length)
    console.log(`Average tokens over ${used.length} answers: ${avg((u) => u.promptTokenCount ?? 0)} in, ${avg((u) => (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0))} out`)
  } finally {
    await vite.close()
  }
}

const i = process.argv.indexOf('--env')
if (process.argv.includes('--fetch')) await fetchPhotos()
else if (i > 0) await run(process.argv[i + 1])
else console.log('Use --fetch or --env <path>')
