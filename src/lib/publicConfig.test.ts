import { describe, expect, it } from 'vitest'
import { cleanSupabaseUrl, DEFAULT_SUPABASE_PUBLISHABLE_KEY, DEFAULT_SUPABASE_URL, isPublicKey, pickSupabaseConfig } from './publicConfig'

const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '')
// Built at runtime so secret scanners don't flag a fake token in the source.
const fakeAccessToken = ['sb', 'p_'].join('') + '0'.repeat(40)
const jwt = (role: string) => `eyJhbGciOiJIUzI1NiJ9.${b64({ role })}.sig`

describe('isPublicKey', () => {
  it('accepts publishable keys and anon JWTs', () => {
    expect(isPublicKey('sb_publishable_abcdefghijklmnop')).toBe(true)
    expect(isPublicKey(jwt('anon'))).toBe(true)
  })
  it('rejects secrets, access tokens and service-role JWTs', () => {
    expect(isPublicKey(fakeAccessToken)).toBe(false)
    expect(isPublicKey('sb_secret_abcdefghijklmnop')).toBe(false)
    expect(isPublicKey(jwt('service_role'))).toBe(false)
    expect(isPublicKey('')).toBe(false)
    expect(isPublicKey(undefined)).toBe(false)
  })
})

describe('cleanSupabaseUrl', () => {
  it('trims paths like /rest/v1/', () => {
    expect(cleanSupabaseUrl('https://abc123.supabase.co/rest/v1/')).toBe('https://abc123.supabase.co')
  })
  it('rejects non-Supabase URLs', () => {
    expect(cleanSupabaseUrl('https://example.com')).toBeNull()
    expect(cleanSupabaseUrl('')).toBeNull()
  })
})

describe('pickSupabaseConfig', () => {
  it('ignores a leaked access token and falls back to the publishable key', () => {
    const c = pickSupabaseConfig('https://rlzhnuakvvwzgdtljiyo.supabase.co', fakeAccessToken)
    expect(c.key).toBe(DEFAULT_SUPABASE_PUBLISHABLE_KEY)
  })
  it('uses valid env values when given', () => {
    expect(pickSupabaseConfig('https://xyz.supabase.co/', 'sb_publishable_zzzzzzzzzzzz')).toEqual({ url: 'https://xyz.supabase.co', key: 'sb_publishable_zzzzzzzzzzzz' })
  })
  it('uses the defaults with no env', () => {
    expect(pickSupabaseConfig()).toEqual({ url: DEFAULT_SUPABASE_URL, key: DEFAULT_SUPABASE_PUBLISHABLE_KEY })
    expect(isPublicKey(DEFAULT_SUPABASE_PUBLISHABLE_KEY)).toBe(true)
  })
})
