# AgriPulse NG

**Live demo:** https://agripulse-ng.vercel.app

**Autonomous Crop Health & Farm Wealth Agent** for smallholder farmers in Kwara State, Nigeria.
Kwara AI Summit hackathon. Theme: *Agentic AI: Building Skills, Creating Wealth*.

It works with **no API keys**. Every external call has a timeout (8 s, or 30 s for diagnosing an
uploaded photo) and a labelled fallback ("Fallback used", in amber), so the
3 built-in samples always give complete results offline. Press **D three times** to force every
fallback (the Offline demo switch).

## Built with AI agents

- **Claude Code** (Anthropic) wrote the code. I asked it to plan the app, build it in phases, write the
  tests, set up Supabase and the Vercel deploy, fix problems I found on the live site, run the accuracy
  check and do the QA review.
- **Gemini** (`gemini-3.1-flash-lite`) is the AI inside the app. It diagnoses leaf photos and reads
  pesticide labels. It did not write code.

What I asked for, what the agent did, how it was checked and what was fixed is logged step by step on the
[build log page](https://agripulse-ng.vercel.app/build-log) (data in `src/data/buildLog.json`).

How the work was checked:

- 230 automated tests pass (Vitest).
- I tried real leaf photos on the live site and reported what failed.
- Accuracy check on 30 labelled photos: 23 correct (77%). Maize 10 of 13, tomato 8 of 9, cassava 5 of 8.
  All 7 wrong answers sounded sure, so the app now caps its confidence at 90% and names look-alike diseases to
  confirm with an extension officer. Details and limits are in `eval/README.md`.
- QA review: 42 problems found and ranked in `docs/qa-review.md`. I chose six to fix before judging; the
  rest are listed there as still open.

## How this scales

- **Cost per photo:** about $0.0018, or $1.83 for 1,000 diagnoses. Over the 30 test photos, `gemini-3.1-flash-lite`
  used 1,547 input and 962 output tokens on average. The
  [published price](https://ai.google.dev/gemini-api/docs/pricing) on 19 December 2026 was $0.25 per million input
  tokens and $1.50 per million output tokens. Hosting and database costs are extra. Half of the test photos were
  answered in under 4.4 seconds.
- **Weak or no internet:** the 3 built-in samples run offline once the page is open. If live weather fails, the app
  uses a labelled seasonal estimate. Diagnosing a new photo needs internet.
- **Farmers without smartphones:** the app includes a working mock-up of a USSD menu (`*347*24#`) and fits the plan
  into one 160-character SMS. Real use needs a USSD code and an SMS provider.
- **Languages:** menus, plans and lessons come in English, Pidgin, Yorùbá, Hausa and Igbo. The Igbo is AI translated.
  Nupe and Baatonum, also spoken in Kwara, are not included: pesticide advice in them needs a native-speaker translator.
- **Extension officers:** `/officer` groups saved reports by LGA, so one officer can see where a disease is spreading.
  It needs sign-in before real use.
- **Hosting:** the app is a static site plus three Edge Functions and a Postgres database. It can start on the Vercel
  and Supabase free plans. Wider use needs paid plans and a limit on requests per person.
- **Before farmers rely on it:** an agronomist should check the doses, native speakers should check the Yorùbá,
  Hausa and Igbo, and accuracy should be tested on local farm photos.

## Open-source code, APIs and data

| Open-source package | Used for | Licence |
| --- | --- | --- |
| React, React DOM | User interface | MIT |
| React Router | Pages | MIT |
| Supabase JS | Database and live updates in the browser | MIT |
| Lucide React | Icons | ISC |
| qrcode.react | "Open on your phone" QR code | ISC |
| Plus Jakarta Sans, JetBrains Mono (Fontsource) | Fonts | OFL-1.1 |
| Tailwind CSS and its Vite plugin | Styling | MIT |
| Vite and its React plugin | Dev server and build | MIT |
| TypeScript | Type checking | Apache-2.0 |
| Vitest | Tests | MIT |
| oxlint | Code checks | MIT |
| DefinitelyTyped (`@types/*`) | Type definitions | MIT |

The Supabase CLI is run with `npx` to set up the database and deploy the Edge Functions.

**APIs and services:** Google Gemini API (diagnosis and label reading), Open-Meteo (weather), Supabase
(Postgres, Edge Functions, Realtime), Vercel (hosting), Google Maps links, WhatsApp `wa.me` links, and the
browser's Web Speech API (reads the plan aloud).

**Data:**

- Prices, seeded outbreak reports and extension desks are sample data. Place coordinates are approximate.
- The accuracy check used 20 photos from the
  [PlantVillage dataset](https://github.com/spMohanty/PlantVillage-Dataset) (its repository states no
  licence), 8 cassava photos from the iCassava 2019 dataset
  ([Hugging Face copy](https://huggingface.co/datasets/dpdl-benchmark/cassava), which states no licence), one
  [Wikimedia Commons photo](https://commons.wikimedia.org/wiki/File:Zea_mays_damaged_by_Spodoptera_frugiperda_(200218-0814).jpg)
  by Wee Hong (CC BY-SA 4.0) and one of my own. The photos are not in this repository; their links are in
  `eval/photos.json`.
- No secret keys are in the repository. The Supabase address and public key in the code are meant to be public.

## Run it

```powershell
npm install
npm run dev
```

Open http://localhost:5173. The extension officer view is at http://localhost:5173/officer.
To demo a "second phone" with no keys, open the app in two tabs and press "Simulate a report from
another phone": the new report appears on both radars with a toast. With Supabase connected, the
report is a real insert delivered by Realtime to every phone.

The gold "60-sec Judge Demo" button plays a timed script that clicks through the real app (Pause, Skip,
Esc to close). "How I built this" (/build-log) shows `src/data/buildLog.json`, `testResults.json`
(refresh it with `npm run test:record`) and `evalResults.json`; each has a template row to copy.

Other commands:

| Command | What it does |
| --- | --- |
| `npm test` | Vitest unit tests (`src/lib`, data, and the Edge Function handlers) |
| `npm run test:record` | Runs the tests and writes the pass count to `src/data/testResults.json` |
| `npm run build` | Type-check and production build |
| `npm run lint` | oxlint |
| `npm run sync:functions` | Copies the shared pure files from `src/lib` into `supabase/functions/_shared` |

## Go live: Supabase + Gemini (optional)

You do these steps yourself, in your own terminal. **Never paste keys into chat or commit them.**

1. **Create a Supabase project** at https://supabase.com/dashboard (free tier is fine). Note the
   project ref (the `xxxx` in `https://xxxx.supabase.co`).
2. **Get a Gemini API key** at https://aistudio.google.com/apikey.
3. **Link the project and create the tables** (the CLI runs through npx; the first run downloads it):

   ```powershell
   npx supabase login
   ```

   ```powershell
   npx supabase link --project-ref YOUR_PROJECT_REF
   ```

   ```powershell
   npx supabase db push
   ```

   This creates `farm_reports`, `farm_report_private` and `label_checks` with RLS on, and turns on
   Realtime for `farm_reports`. Then open Dashboard → SQL Editor, paste the contents of
   `supabase/seed.sql` and run it once, to add the 12 sample reports (`sample = true`).
4. **Store the Gemini key as a server-side secret** (it never reaches the browser):

   ```powershell
   npx supabase secrets set GEMINI_API_KEY=your-key GEMINI_MODEL=gemini-3.1-flash-lite
   ```

5. **Deploy the Edge Functions**:

   ```powershell
   npx supabase functions deploy analyze-farm check-label mark-visited --use-api
   ```

6. **Point the app at your project.** Copy `.env.example` to `.env.local` and fill in
   `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (Dashboard → Project Settings → API; the
   anon / publishable key is designed to be public). Restart `npm run dev`. The header pill turns
   green: "Live: Gemini + Supabase".

## Deploy the web app

The app is a static site (`npm run build` → `dist/`), so any static host works. Page refreshes on
`/officer` and `/build-log` are handled by `public/_redirects` (Netlify) and `vercel.json` (Vercel).
Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the host's environment settings to go live;
without them the deployed app runs in Demo mode. Never put `GEMINI_API_KEY` in the host settings:
it lives only in Supabase secrets.

## How the backend works

- **analyze-farm** (`supabase/functions/analyze-farm`): photo + crop + LGA + note → Gemini
  (`responseMimeType: application/json` + `responseSchema`) → `validateDiagnosis` (clamps numbers,
  whitelists enums, requires 3+ steps; on failure returns a structured fallback). Saves a report
  when not healthy and confidence ≥ 40. Built-in samples skip Gemini and save with `source = preset`.
  Gemini gets 25 s on the server so a fallback still arrives inside the browser's 30 s budget.
- **check-label**: Gemini Vision reads the label fields → `labelCheck` verdict, using today's date
  in Africa/Lagos. Each check is logged in `label_checks`.
- **mark-visited**: sets a report's status to `visited`. **Demo only: it has no authentication in
  this prototype**, so anyone with the URL can mark a report visited. A real deployment needs
  extension-officer sign-in.
- The model name comes from the `GEMINI_MODEL` secret (code default `gemini-2.5-flash`, but Google no longer offers it to new keys, so set `gemini-3.1-flash-lite`: about 4 s for the AI answer and 9 to 10 s for the whole run on the live site in testing); the key from
  `GEMINI_API_KEY`, server-side only.

### Data and privacy

- Sample data only. No names or phone numbers are collected. Seeded rows are marked `sample`.
- `farm_reports` holds only the public columns (id, created_at, crop, lga, state, lat, lon,
  disease, severity, confidence, status, sample). Anon can read just those, and Realtime
  broadcasts that table.
- The private fields (`farmer_note`, `diagnosis`) and the detail fields (`pathogen`,
  `leaf_area_pct`, `source`) live in `farm_report_private`, which anon cannot read at all. They are
  kept off the broadcast table because Realtime can send whole rows.
- There are no insert, update or delete policies: all writes go through the Edge Functions with the
  service role.

## Safety

Advice is sample guidance. The app always shows: "Verify exact chemical dosage with a certified
agro-dealer before spraying. Always read the label." Prices are indicative, Dec 2026. Active
ingredients are generic; no brand names.
