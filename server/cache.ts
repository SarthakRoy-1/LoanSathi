// A small bounded memory: least recently used out first, each entry with a time limit. `sizeOf` lets one cache be bounded by bytes.
// shortcut: each server instance keeps its own, so a warm cache is per instance; a shared store is the upgrade if that ever matters.
export function lru<T>(most: number, ttlMs: number, sizeOf: (value: T) => number = () => 1, now: () => number = Date.now) {
  const kept = new Map<string, { value: T; until: number; size: number }>()
  let total = 0
  const drop = (key: string) => {
    total -= kept.get(key)?.size ?? 0
    kept.delete(key)
  }
  return {
    get(key: string): T | undefined {
      const hit = kept.get(key)
      if (!hit) return undefined
      if (hit.until <= now()) return void drop(key)
      kept.delete(key)
      kept.set(key, hit)
      return hit.value
    },
    set(key: string, value: T, ttl = ttlMs) {
      drop(key)
      const size = sizeOf(value)
      if (size > most) return
      kept.set(key, { value, size, until: now() + ttl })
      total += size
      while (total > most) drop(kept.keys().next().value!)
    },
    drop,
    clear: () => (kept.clear(), void (total = 0)),
  }
}
