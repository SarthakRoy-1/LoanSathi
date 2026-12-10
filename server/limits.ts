// A first gate in front of every /api/* route: per client address, with Retry-After on the refusal.
// The paid routes (stt, tts, understand, translate) have their own, tighter limits per page token, address and bank in sathiApi.ts.
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Api } from './app.ts'
import { clientIp } from './ip.ts'
import { limiter } from './limiter.ts'
import type { Hit } from './limiter.ts'

/** [per minute, burst] for each kind of route, per address. */
export const RATES = {
  all: [300, 100],
  login: [10, 5],
  admin: [120, 60],
  pair: [20, 10],
  token: [3000, 1000],
  pack: [60, 30],
} as const

/** The seconds to wait if this request is over a limit, else 0. */
export function waitFor(hit: Hit, path: string, ip: string): number {
  const rule = (name: keyof typeof RATES) => hit(`${name}:${ip}`, RATES[name][0], RATES[name][1])
  const kind = path === '/api/admin/login' ? 'login' : path.startsWith('/api/admin/') ? 'admin' : path === '/api/sathi/pair' ? 'pair' : path === '/api/sathi/token' ? 'token' : path === '/api/sathi/pack' ? 'pack' : null
  // The token route has its own, much higher allowance: a bank's server asks for every visitor's token from the same few addresses.
  return (kind === 'token' ? 0 : rule('all')) || (kind ? rule(kind) : 0)
}

/** Wraps the api so a request over its address limit is answered 429 before anything else runs (no database work: a flood must stay cheap). */
export function rateLimited(api: Api, hit: Hit = limiter()): Api {
  return (req: IncomingMessage, res: ServerResponse, headers: Record<string, string>) => {
    const path = (req.url ?? '').split('?')[0]
    if (!path.startsWith('/api/')) return api(req, res, headers)
    const wait = waitFor(hit, path, clientIp(req))
    if (!wait) return api(req, res, headers)
    // The refusal carries nothing private, so any page may read it and back off; the page's own origin is echoed for that.
    const origin = req.headers.origin
    const cors = path.startsWith('/api/sathi/') && origin ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Expose-Headers': 'Retry-After', Vary: 'Origin' } : {}
    res.writeHead(429, { ...headers, ...cors, 'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8', 'Retry-After': String(wait) })
    res.end(JSON.stringify({ error: 'tooManyTries', retryAfter: wait }))
    return true
  }
}
