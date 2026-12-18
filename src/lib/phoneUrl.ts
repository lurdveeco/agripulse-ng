/**
 * The address a phone should open to try the app.
 * On a deployed site that is just the current page. On the laptop's dev server
 * ("localhost"), a phone can't reach "localhost", so swap in the laptop's
 * Wi-Fi address (the phone must be on the same Wi-Fi).
 */
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1'])

export interface PhoneUrl {
  url: string
  /** True when we swapped localhost for the laptop's Wi-Fi address. */
  lan: boolean
  /** True when the URL is localhost and no Wi-Fi address is known: a phone can't open it. */
  unreachable: boolean
}

export function phoneUrl(href: string, lanIp: string | null | undefined): PhoneUrl {
  let u: URL
  try {
    u = new URL(href)
  } catch {
    return { url: href, lan: false, unreachable: true }
  }
  // Only the app itself, not the page the judge happens to be on.
  u.pathname = '/'
  u.search = ''
  u.hash = ''
  if (!LOCAL_HOSTS.has(u.hostname)) return { url: u.toString(), lan: false, unreachable: false }
  if (lanIp && /^\d{1,3}(\.\d{1,3}){3}$/.test(lanIp)) {
    u.hostname = lanIp
    return { url: u.toString(), lan: true, unreachable: false }
  }
  return { url: u.toString(), lan: false, unreachable: true }
}
