// The only API: read the demo account, or ask for one change to it.
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { BankDb } from './bankDb.ts'

const MAX_BODY = 1024
const PER_MINUTE = 60

export function bankApi(bank: BankDb) {
  const seen = new Map<string, { count: number; until: number }>()
  const tooFast = (who: string) => {
    const now = Date.now()
    let entry = seen.get(who)
    if (!entry || entry.until < now) {
      // shortcut: the whole table is dropped when it grows large; use a proper limiter behind a public proxy.
      if (seen.size > 1000) seen.clear()
      seen.set(who, (entry = { count: 0, until: now + 60_000 }))
    }
    return ++entry.count > PER_MINUTE
  }

  /** Answers the request and returns true when the address is under /api/. */
  return (req: IncomingMessage, res: ServerResponse, headers: Record<string, string>): boolean => {
    const path = (req.url ?? '').split('?')[0]
    if (!path.startsWith('/api/')) return false
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { ...headers, 'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(body))
    }
    const fail = (error: unknown) => {
      console.error('bank api error', (error as Error).name)
      send(500, { error: 'Something went wrong' })
    }
    const change = (body: string) => {
      let action: unknown
      try {
        action = JSON.parse(body)
      } catch {
        return send(400, { error: 'Bad request' })
      }
      try {
        const result = bank.act(action)
        send(result.refusal === 'badRequest' ? 400 : 200, result)
      } catch (error) {
        fail(error)
      }
    }
    try {
      if (path !== '/api/bank') send(404, { error: 'Not found' })
      else if (req.method === 'GET') send(200, bank.read())
      else if (req.method !== 'POST') send(405, { error: 'Method not allowed' })
      // Another site cannot send JSON here without being asked first, so only our own pages get through.
      else if (req.headers['sec-fetch-site'] === 'cross-site') send(403, { error: 'Forbidden' })
      else if (!req.headers['content-type']?.startsWith('application/json')) send(415, { error: 'JSON only' })
      else if (tooFast(req.socket.remoteAddress ?? '')) send(429, { error: 'Too many requests' })
      else {
        let body = ''
        let size = 0
        req.on('data', (chunk: Buffer) => {
          size += chunk.length
          if (size <= MAX_BODY) body += chunk
        })
        req.on('end', () => (size > MAX_BODY ? send(413, { error: 'Too large' }) : change(body)))
      }
    } catch (error) {
      fail(error)
    }
    return true
  }
}
export type BankApi = ReturnType<typeof bankApi>
