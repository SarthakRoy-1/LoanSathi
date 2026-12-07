import type { IncomingMessage } from 'node:http'

/** Who is asking, for per-address limits. Behind Vercel the socket is the proxy, so with TRUST_PROXY=1 the first X-Forwarded-For value is used; otherwise only the socket (a header anyone can send must not pick the address). */
export function clientIp(req: IncomingMessage, env: Record<string, string | undefined> = process.env): string {
  const forwarded = req.headers['x-forwarded-for']
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0].trim()
  return env.TRUST_PROXY === '1' && first ? first : req.socket.remoteAddress ?? ''
}
