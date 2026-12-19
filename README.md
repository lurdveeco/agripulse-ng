# AgriPulse NG

**Live demo:** https://agripulse-ng.vercel.app

**Autonomous Crop Health & Farm Wealth Agent** for smallholder farmers in Kwara State, Nigeria.
Kwara AI Summit hackathon. Theme: *Agentic AI: Building Skills, Creating Wealth*.

It works with **no API keys**. Every external call (Open-Meteo, Supabase, and Gemini inside the
Edge Functions) has an 8 s timeout and a labelled fallback ("Fallback used", in amber), so the
3 built-in samples always give complete results offline. Press **D three times** to force every
fallback (the Offline demo switch).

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
  Gemini gets 7 s on the server so a fallback still arrives inside the browser's 8 s budget.
- **check-label**: Gemini Vision reads the label fields → `labelCheck` verdict, using today's date
  in Africa/Lagos. Each check is logged in `label_checks`.
- **mark-visited**: sets a report's status to `visited`. **Demo only: it has no authentication in
  this prototype**, so anyone with the URL can mark a report visited. A real deployment needs
  extension-officer sign-in.
- The model name comes from the `GEMINI_MODEL` secret (code default `gemini-2.5-flash`, but Google no longer offers it to new keys, so set `gemini-3.1-flash-lite`: about 4 s per diagnosis in testing); the key from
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
