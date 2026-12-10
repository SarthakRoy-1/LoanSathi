// A token bucket per key, counted in this server's memory. `hit` takes one token and returns 0 when the request may go on,
// or the whole seconds to wait (for Retry-After) when the key is out of tokens.
// shortcut: each Vercel instance counts for itself, so the real ceiling is (limit x live instances); the paid-call cap that must hold
// everywhere (per bank per day) lives in the database, see tenants.countUse.
export type Hit = (key: string, perMinute: number, burst?: number) => number

export function limiter(now: () => number = Date.now, most = 20_000): Hit {
  const buckets = new Map<string, { tokens: number; at: number }>()
  return (key, perMinute, burst = perMinute) => {
    const t = now()
    const rate = perMinute / 60_000
    let bucket = buckets.get(key)
    if (!bucket) {
      if (buckets.size >= most) {
        // Idle for two minutes means full again, so forgetting it changes nothing; if that frees nothing, start over rather than grow.
        for (const [k, b] of buckets) if (t - b.at > 120_000) buckets.delete(k)
        if (buckets.size >= most) buckets.clear()
      }
      buckets.set(key, (bucket = { tokens: burst, at: t }))
    }
    bucket.tokens = Math.min(burst, bucket.tokens + (t - bucket.at) * rate)
    bucket.at = t
    if (bucket.tokens >= 1) return (bucket.tokens -= 1), 0
    return Math.max(1, Math.ceil((1 - bucket.tokens) / rate / 1000))
  }
}
