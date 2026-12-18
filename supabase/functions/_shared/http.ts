// Deno-side helpers shared by the Edge Functions.
import { createClient } from 'npm:@supabase/supabase-js@2'
import type { GeminiDeps, Reply } from './handlers.ts'

export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

export function serveJson(handler: (body: unknown) => Promise<Reply>) {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
    if (req.method !== 'POST') return json({ status: 405, body: { error: 'POST only' } })
    let body: unknown
    try {
      body = await req.json()
    } catch {
      return json({ status: 400, body: { error: 'Body must be JSON' } })
    }
    try {
      return json(await handler(body))
    } catch (err) {
      console.error(err)
      return json({ status: 500, body: { error: 'Server error' } })
    }
  })
}

function json(r: Reply): Response {
  return new Response(JSON.stringify(r.body), { status: r.status, headers: { ...CORS, 'Content-Type': 'application/json' } })
}

/** Service-role client: Edge Functions are the only writers (RLS has no write policies). */
export function adminClient() {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  })
}

export function geminiDeps(): GeminiDeps {
  return {
    apiKey: Deno.env.get('GEMINI_API_KEY'),
    model: Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash',
    post: async (url, apiKey, body, signal) => {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(body),
        signal,
      })
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`)
      return await res.json()
    },
  }
}
