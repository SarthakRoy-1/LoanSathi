// Keeps a page token fresh. A token lasts 15 minutes; with data-token-url the page asks the bank's own server (same origin only,
// so a page can never be pointed at someone else's address) for a new one shortly before it runs out, or once after a 401.
export const TOKEN_LIFE_MS = 15 * 60_000
export const REFRESH_AFTER_MS = 13 * 60_000

/** The URL as written, if it resolves to the page's own origin; otherwise null. */
export function sameOriginUrl(raw: string | undefined, origin: string): string | null {
  if (!raw) return null
  try {
    const url = new URL(raw, origin)
    return url.origin === origin ? url.href : null
  } catch {
    return null
  }
}

export interface TokenSource { get(): Promise<string>; refresh(): Promise<boolean> }

export function tokenSource(first: string, url: string | null, doFetch: typeof fetch = fetch, now: () => number = Date.now): TokenSource {
  let token = first
  let at = now()
  let pending: Promise<boolean> | null = null
  const refresh = () =>
    url ? (pending ??= (async () => {
      try {
        const response = await doFetch(url, { credentials: 'same-origin', signal: AbortSignal.timeout(8000) })
        const next = response.ok ? ((await response.json()) as { token?: unknown }).token : undefined
        if (typeof next !== 'string' || !next) return false
        token = next
        at = now()
        return true
      } catch {
        return false
      } finally {
        pending = null
      }
    })()) : Promise.resolve(false)
  return {
    refresh,
    async get() {
      if (url && now() - at > REFRESH_AFTER_MS) await refresh()
      return token
    },
  }
}
