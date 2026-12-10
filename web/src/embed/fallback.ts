// When the server's voice, ears or model fail on the page: one failure costs only that one turn; several in a row rest that part
// for a short while, then it is tried again. Pure logic; the panel decides what to do instead.
export const FAILURES = 3
export const REST_MS = 30_000

export function service(now: () => number = Date.now) {
  let failures = 0
  let until = 0
  const rest = () => void (until = now() + REST_MS)
  return {
    up: () => now() >= until,
    ok: () => void ((failures = 0), (until = 0)),
    fail: () => void (++failures >= FAILURES && rest()),
    rest,
  }
}

/** The browser refused to start sound without a tap (iOS): the voice service is fine, so it is kept. */
export const needsTap = (error: unknown) => (error as { name?: string } | null)?.name === 'NotAllowedError'
