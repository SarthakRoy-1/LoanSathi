import type { IncomingMessage } from 'node:http'

/** An IPv6 customer holds a whole /64, so per-address limits count the /64, not one of its countless addresses. */
function group(ip: string): string {
  if (!ip.includes(':') || ip.includes('.')) return ip
  const [head, tail] = ip.split('::')
  const parts = head ? head.split(':') : []
  if (tail !== undefined) parts.push(...new Array(Math.max(0, 8 - parts.length - (tail ? tail.split(':').length : 0))).fill('0'), ...(tail ? tail.split(':') : []))
  return `${parts.slice(0, 4).join(':')}::/64`
}

/**
 * Who is asking, for per-address limits. A header anyone can send must never pick the address:
 * on Vercel (env VERCEL) the header Vercel itself writes and overwrites; behind your own proxy (TRUST_PROXY=1) the value that proxy
 * appended, which is the LAST one (earlier ones come from the client); otherwise only the socket.
 */
export function clientIp(req: IncomingMessage, env: Record<string, string | undefined> = process.env): string {
  const values = (name: string) => [req.headers[name] ?? []].flat().join(',').split(',').map((v) => v.trim()).filter(Boolean)
  const forwarded = env.VERCEL ? values('x-vercel-forwarded-for')[0] ?? values('x-real-ip')[0] : env.TRUST_PROXY === '1' ? values('x-forwarded-for').at(-1) : undefined
  return group(forwarded ?? req.socket.remoteAddress ?? '')
}
