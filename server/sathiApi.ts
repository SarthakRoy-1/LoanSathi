// What a bank's server and pages can ask of Sathi: pair with a code, get a page token, fetch the bank's pack and settings,
// and (keyed mode, only for a page with a token, only when the bank turned it on and the server has the key) turn speech into
// text, text into speech, and a spoken request into one of the pack's own options.
import type { IncomingMessage, ServerResponse } from 'node:http'
import { LANGS } from '../web/src/journey.ts'
import type { Lang } from '../web/src/journey.ts'
import { MAX_ASK, MAX_AUDIO, MAX_SAY, openKeyed } from './keyed.ts'
import type { Keyed } from './keyed.ts'
import type { Tenants, TenantError } from './tenants.ts'

const MAX_BODY = 2048
const STATUS: Record<TenantError, number> = { badName: 400, badOrigin: 400, badCode: 400, tooManyTries: 429, badSignature: 401 }

export function sathiApi(tenants: Tenants, keyed: Keyed = openKeyed({}), dailyLimit = 1000, now: () => number = Date.now) {
  // shortcut: counted in memory per address; use a proper limiter behind a public proxy.
  const seen = new Map<string, { count: number; until: number }>()
  const tooFast = (who: string) => {
    const now = Date.now()
    let entry = seen.get(who)
    if (!entry || entry.until < now) {
      if (seen.size > 1000) seen.clear()
      seen.set(who, (entry = { count: 0, until: now + 60_000 }))
    }
    return ++entry.count > 30
  }

  // Keyed calls cost the owner money, so they are counted per address and per bank.
  const windows = new Map<string, { count: number; until: number }>()
  const overLimit = (who: string, most: number) => {
    const now = Date.now()
    let entry = windows.get(who)
    if (!entry || entry.until < now) {
      if (windows.size > 2000) windows.clear()
      windows.set(who, (entry = { count: 0, until: now + 60_000 }))
    }
    return ++entry.count > most
  }
  // shortcut: the day's count is kept in memory per bank, so a restart resets it; keep it in the database if the cap must survive restarts.
  const days = new Map<number, { day: string; count: number }>()
  /** Counts one keyed call for this bank today (UTC); false once the bank has used its cap, so the page uses browser speech. */
  const underDailyCap = (siteId: number) => {
    const day = new Date(now()).toISOString().slice(0, 10)
    const entry = days.get(siteId)?.day === day ? days.get(siteId)! : { day, count: 0 }
    days.set(siteId, entry)
    return ++entry.count <= dailyLimit
  }
  const FAILED = { unavailable: 503, timeout: 504, failed: 502 } as const

  /** Answers the request and returns true when the address is under /api/sathi/. */
  return (req: IncomingMessage, res: ServerResponse, headers: Record<string, string>): boolean => {
    const path = (req.url ?? '').split('?')[0]
    if (!path.startsWith('/api/sathi/')) return false
    const send = (status: number, body: unknown, extra: Record<string, string> = {}) => {
      res.writeHead(status, { ...headers, 'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8', ...extra })
      res.end(status === 204 ? undefined : JSON.stringify(body))
    }
    const bearer = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '')?.[1]
    const origin = req.headers.origin
    /** The page token for this request, valid only from the web address it was made for. */
    const pageSite = () => tenants.check(bearer, origin)
    // Another web address is allowed in only when the token is for it.
    const cors = (): Record<string, string> => (pageSite() ? { 'Access-Control-Allow-Origin': origin!, Vary: 'Origin' } : {})

    const withBody = (run: (body: unknown) => void) => {
      if (!req.headers['content-type']?.startsWith('application/json')) return send(415, { error: 'JSON only' })
      if (tooFast(req.socket.remoteAddress ?? '')) return send(429, { error: 'tooManyTries' })
      let body = ''
      let size = 0
      req.on('data', (chunk: Buffer) => {
        size += chunk.length
        if (size <= MAX_BODY) body += chunk
      })
      req.on('end', () => {
        if (size > MAX_BODY) return send(413, { error: 'Too large' })
        try {
          run(JSON.parse(body))
        } catch (error) {
          if (error instanceof SyntaxError) return send(400, { error: 'Bad request' })
          console.error('sathi api error', (error as Error).name)
          send(500, { error: 'Something went wrong' })
        }
      })
    }

    /** The whole body up to the limit, or null when it is longer. */
    const rawBody = (limit: number) => new Promise<Buffer | null>((done) => {
      const chunks: Buffer[] = []
      let size = 0
      req.on('data', (chunk: Buffer) => {
        size += chunk.length
        if (size <= limit) chunks.push(chunk)
      })
      req.on('end', () => done(size > limit ? null : Buffer.concat(chunks)))
      req.on('error', () => done(null))
    })

    // Counted only when a third party is about to be called; the same refusal as a missing key, so the page says "Using basic voice".
    const overCap = (siteId: number) => !underDailyCap(siteId) && (send(503, { error: 'unavailable', reason: 'dailyLimit' }, cors()), true)

    /** stt, tts and understand: the same checks, in order, before anything is sent to a third party. */
    const keyedRoute = async (route: string) => {
      const site = pageSite()
      if (!site) return send(401, { error: 'Not allowed' })
      if (overLimit(`ip:${req.socket.remoteAddress}`, 40) || overLimit(`bank:${site.siteId}`, 120)) return send(429, { error: 'tooManyTries' }, cors())
      const settings = tenants.settings(site.siteId)
      const have = keyed.available()
      // Off for this bank, or no key on this server: the page carries on with browser speech and its own matching.
      if (!settings || !(route === 'understand' ? settings.ai && have.openrouter : settings.sarvam && have.sarvam)) return send(503, { error: 'unavailable' }, cors())
      const audio = route === 'stt'
      const limit = audio ? MAX_AUDIO : 4096
      const type = req.headers['content-type'] ?? ''
      if (!(audio ? /^audio\/[\w.+-]+/.test(type) : type.startsWith('application/json'))) return send(415, { error: audio ? 'Audio only' : 'JSON only' }, cors())
      if (Number(req.headers['content-length'] ?? 0) > limit) return send(413, { error: 'Too large' }, cors())
      const body = await rawBody(limit)
      if (!body) return send(413, { error: 'Too large' }, cors())
      let input: Record<string, unknown> = {}
      if (!audio) {
        try {
          input = JSON.parse(body.toString('utf8')) as Record<string, unknown>
        } catch {
          return send(400, { error: 'Bad request' }, cors())
        }
      }
      const url = new URL(req.url ?? '', 'http://x')
      const lang = (audio ? url.searchParams.get('lang') : input?.lang) as Lang
      if (!LANGS.includes(lang)) return send(400, { error: 'Bad request' }, cors())
      if (audio) {
        if (!body.length) return send(400, { error: 'Bad request' }, cors())
        if (overCap(site.siteId)) return
        const result = await keyed.transcribe(body, type.split(';')[0], lang)
        return 'error' in result ? send(FAILED[result.error], { error: result.error }, cors()) : send(200, result, cors())
      }
      const { text, utterance, page } = input
      if (route === 'tts') {
        if (typeof text !== 'string' || !text.trim() || text.length > MAX_SAY) return send(400, { error: 'Bad request' }, cors())
        if (overCap(site.siteId)) return
        const result = await keyed.speak(text, lang)
        if ('error' in result) return send(FAILED[result.error], { error: result.error }, cors())
        res.writeHead(200, { ...headers, 'Cache-Control': 'no-store', 'Content-Type': result.type, ...cors() })
        return void res.end(result.audio)
      }
      const pack = tenants.pack(site.siteId)
      if (typeof utterance !== 'string' || !utterance.trim() || utterance.length > MAX_ASK || !pack?.site) return send(400, { error: 'Bad request' }, cors())
      if (overCap(site.siteId)) return
      const result = await keyed.understand(pack, utterance, page)
      return 'error' in result ? send(FAILED[result.error], { error: result.error }, cors()) : send(200, result, cors())
    }

    /** What the page is told: a keyed feature counts only when the bank turned it on and this server has its key. */
    const effective = (settings: NonNullable<ReturnType<Tenants['settings']>>) => ({ ...settings, sarvam: settings.sarvam && keyed.available().sarvam, ai: settings.ai && keyed.available().openrouter })

    const answer = (result: object) => ('error' in result ? send(STATUS[(result as { error: TenantError }).error], result) : send(200, result))
    const method = req.method ?? ''

    if (path === '/api/sathi/pair') {
      if (method !== 'POST') return send(405, { error: 'Method not allowed' }), true
      withBody((body) => {
        const { code, origin: claimed } = (body ?? {}) as Record<string, unknown>
        answer(tenants.pair(code, claimed))
      })
    } else if (path === '/api/sathi/token') {
      if (method !== 'POST') return send(405, { error: 'Method not allowed' }), true
      withBody((body) => {
        const { siteId, stamp, body: signed, signature } = (body ?? {}) as Record<string, unknown>
        answer(tenants.token(siteId, stamp, signed, signature))
      })
    } else if (path === '/api/sathi/stt' || path === '/api/sathi/tts' || path === '/api/sathi/understand') {
      if (method === 'OPTIONS') send(204, undefined, tenants.knows(origin) ? previewHeaders(origin) : {})
      else if (method !== 'POST') send(405, { error: 'Method not allowed' })
      else keyedRoute(path.slice('/api/sathi/'.length)).catch((error) => {
        console.error('sathi keyed error', (error as Error).name)
        if (!res.headersSent) send(500, { error: 'Something went wrong' })
      })
    } else if (path === '/api/sathi/pack') {
      if (method === 'OPTIONS') {
        // The browser asks before sending the token, with no token yet: it is answered only for a connected bank's address.
        send(204, undefined, tenants.knows(origin) ? previewHeaders(origin) : {})
      } else if (method !== 'GET') send(405, { error: 'Method not allowed' })
      else {
        const site = pageSite()
        const pack = site && tenants.pack(site.siteId)
        if (!pack) send(401, { error: 'Not allowed' })
        else send(200, { pack, settings: effective(tenants.settings(site.siteId)!) }, cors())
      }
    } else send(404, { error: 'Not found' })
    return true
  }
}

/** For the request before the real one, which carries no token: the web address must be one a bank registered. */
function previewHeaders(origin: string | undefined): Record<string, string> {
  return origin ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'authorization, content-type', 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '600', Vary: 'Origin' } : {}
}
