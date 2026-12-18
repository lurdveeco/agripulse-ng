/**
 * Public Supabase settings for the browser.
 *
 * The project URL and the publishable key are public by design (RLS protects the data),
 * so they are committed here as defaults. Environment variables override them, but only
 * with a key that is safe to ship to the browser: a secret key or a personal access token
 * pasted by mistake is ignored, never bundled.
 */

export const DEFAULT_SUPABASE_URL = 'https://rlzhnuakvvwzgdtljiyo.supabase.co'
export const DEFAULT_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_d-gqQyQe0y2YNduta9zDWw_u7GDXcO2'

/** True only for keys meant for browsers: sb_publishable_… or a legacy JWT with role "anon". */
export function isPublicKey(key: string | undefined | null): boolean {
  const k = (key ?? '').trim()
  if (/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(k)) return true
  const parts = k.split('.')
  if (parts.length !== 3 || !k.startsWith('eyJ')) return false
  try {
    const json = atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'))
    return (JSON.parse(json) as { role?: string }).role === 'anon'
  } catch {
    return false
  }
}

/** Cleans a project URL down to its origin (people often paste …/rest/v1/). Null if not a Supabase URL. */
export function cleanSupabaseUrl(url: string | undefined | null): string | null {
  const u = (url ?? '').trim()
  const m = /^(https:\/\/[a-z0-9-]+\.supabase\.(?:co|in))(?:\/.*)?$/i.exec(u)
  return m ? m[1] : null
}

export function pickSupabaseConfig(envUrl?: string, envKey?: string) {
  return {
    url: cleanSupabaseUrl(envUrl) ?? DEFAULT_SUPABASE_URL,
    key: isPublicKey(envKey) ? envKey!.trim() : DEFAULT_SUPABASE_PUBLISHABLE_KEY,
  }
}
