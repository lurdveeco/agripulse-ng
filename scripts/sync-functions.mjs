// Copy the pure src/lib files the Edge Functions share into supabase/functions/_shared.
// Run with `npm run sync:functions`. A Vitest test fails if the copies drift.
import { readFileSync, writeFileSync } from 'node:fs'

export const SHARED = ['validateDiagnosis.ts', 'labelCheck.ts', 'gemini.ts']
export const HEADER = '// COPY of src/lib — edit the original and run `npm run sync:functions`.\n'

for (const f of SHARED) {
  const src = readFileSync(new URL(`../src/lib/${f}`, import.meta.url), 'utf8')
  writeFileSync(new URL(`../supabase/functions/_shared/${f}`, import.meta.url), HEADER + src)
  console.log(`synced ${f}`)
}
