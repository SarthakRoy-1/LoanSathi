// What a bank's server and pages can ask of Sathi: pair with a code, get a page token, fetch the bank's pack and settings,
// and (keyed mode, only for a page with a token, only when the bank turned it on and the server has the key) turn speech into
// text, text into speech, and a spoken request into one of the pack's own options.
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Lang } from '../web/src/journey.ts'
import { readBody } from './body.ts'
import { clientIp } from './ip.ts'
import { limiter } from './limiter.ts'
import type { Hit } from './limiter.ts'
import { MAX_ASK, MAX_AUDIO, MAX_SAY, openKeyed, speakerOk, toneOk, tongueOf, VOICED } from './keyed.ts'
import type { Keyed } from './keyed.ts'
import type { Tenants, TenantError } from './tenants.ts'

const MAX_BODY = 2048
const STATUS: Record<TenantError, number> = { badName: 400, badOrigin: 400, badCode: 400, tooManyTries: 429, badSignature: 401 }

export function sathiApi(tenants: Tenants, keyed: Keyed = openKeyed({}), dailyLimit = 1000, now: () => number = Date.now, hit: Hit = limiter(now), bankPerMinute = 600) {
  // Keyed calls cost the owner money, so each page token, each address and each bank has its own per-minute allowance (counted in this
  // instance's memory, see limiter.ts). Each returns 0, or the seconds to wait.
  // The day's count lives in the database (one row per bank per UTC day), so every server instance shares it.
  /** Counts one keyed call for this bank today (UTC); false once the bank has used its cap, so the page uses browser speech. */
  const underDailyCap = async (siteId: number) => (await tenants.countUse(siteId, new Date(now()).toISOString().slice(0, 10))) <= dailyLimit
  const FAILED = { unavailable: 503, timeout: 504, failed: 502 } as const

  /** Answers the request and returns true when the address is under /api/sathi/. The work finishes after it returns. */
  return (req: IncomingMessage, res: ServerResponse, headers: Record<string, string>): boolean => {
    const path = (req.url ?? '').split('?')[0]
    if (!path.startsWith('/api/sathi/')) return false
    const send = (status: number, body: unknown, extra: Record<string, string> = {}) => {
      res.writeHead(status, { ...headers, 'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8', ...extra })
      res.end(status === 204 ? undefined : JSON.stringify(body))
    }
    route(req, res, headers, path, send).catch((error) => {
      console.error('sathi api error', (error as Error).name)
      if (!res.headersSent) send(500, { error: 'Something went wrong' })
    })
    return true
  }

  async function route(req: IncomingMessage, res: ServerResponse, headers: Record<string, string>, path: string, send: (status: number, body: unknown, extra?: Record<string, string>) => void) {
    const bearer = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '')?.[1]
    const origin = req.headers.origin
    const method = req.method ?? ''
    const ip = clientIp(req)
    const tokenKey = (bearer ?? '').slice(0, 80)
    const tooMany = (wait: number, extra: Record<string, string> = {}) => send(429, { error: 'tooManyTries', retryAfter: wait }, { ...extra, 'Retry-After': String(wait), 'Access-Control-Expose-Headers': 'Retry-After' })
    /** The page token for this request, valid only from the web address it was made for. The preflight carries none. */
    const site = method !== 'OPTIONS' && (path === '/api/sathi/pack' || /^\/api\/sathi\/(stt|tts|understand|translate)$/.test(path)) ? await tenants.check(bearer, origin) : null
    // Another web address is allowed in only when the token is for it.
    const cors = (): Record<string, string> => (site ? { 'Access-Control-Allow-Origin': origin!, Vary: 'Origin' } : {})

    /** A refused token still answers with the page's own address when a connected bank has it, so the browser lets the page read the 401 and ask its bank for a new token. */
    const denied = async () => send(401, { error: 'Not allowed' }, (await tenants.knows(origin)) ? { 'Access-Control-Allow-Origin': origin!, Vary: 'Origin' } : {})

    /** The JSON body, or undefined after answering with the reason it cannot be used. */
    const jsonBody = async (): Promise<unknown> => {
      if (!req.headers['content-type']?.startsWith('application/json')) return send(415, { error: 'JSON only' })
      // The token route is called by a bank's own server for every page load, so one address stands for many visitors.
      const wait = path === '/api/sathi/token' ? hit(`token:${ip}`, 3000, 1000) : hit(`pair:${ip}`, 30, 10)
      if (wait) return tooMany(wait)
      const raw = await readBody(req, MAX_BODY)
      if (!raw) return send(413, { error: 'Too large' })
      try {
        return JSON.parse(raw.toString('utf8'))
      } catch {
        return send(400, { error: 'Bad request' })
      }
    }

    // Counted only when a third party is about to be called; the same refusal as a missing key, so the page says "Using basic voice".
    const overCap = async (siteId: number) => {
      // Only a request about to be paid for counts against the per-minute limits, so refused ones cannot use them up.
      const wait = hit(`tok:${tokenKey}`, 30, 10) || hit(`ip:${ip}`, 40, 15) || hit(`bank:${siteId}`, bankPerMinute, Math.ceil(bankPerMinute / 4))
      if (wait) return tooMany(wait, cors()), true
      return !(await underDailyCap(siteId)) && (send(503, { error: 'unavailable', reason: 'dailyLimit' }, cors()), true)
    }

    /** stt, tts and understand: the same checks, in order, before anything is sent to a third party. */
    const keyedRoute = async (route: string) => {
      if (!site) return denied()
      // Cheap guard first, so a flood of bad requests cannot make the server read and parse without end.
      const flood = hit(`raw:${ip}`, 300, 100)
      if (flood) return tooMany(flood, cors())
      const settings = await tenants.settings(site.siteId)
      const have = keyed.available()
      // Off for this bank, or no key on this server: the page carries on with browser speech and its own matching.
      // Translation uses Sarvam's translation model when the bank uses Sarvam, else the language model when it uses that.
      const via = { sarvam: settings?.sarvam === true && have.sarvam, ai: settings?.ai === true && have.openrouter }
      if (!settings || !(route === 'translate' ? via.sarvam || via.ai : route === 'understand' ? via.ai : via.sarvam)) return send(503, { error: 'unavailable' }, cors())
      const audio = route === 'stt'
      const limit = audio ? MAX_AUDIO : 4096
      const type = req.headers['content-type'] ?? ''
      if (!(audio ? /^audio\/[\w.+-]+/.test(type) : type.startsWith('application/json'))) return send(415, { error: audio ? 'Audio only' : 'JSON only' }, cors())
      if (Number(req.headers['content-length'] ?? 0) > limit) return send(413, { error: 'Too large' }, cors())
      const body = await readBody(req, limit)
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
      // The language is only a hint for speech to text (Sarvam works it out); it must be one Sathi knows for the other routes.
      const lang = tongueOf(audio ? url.searchParams.get('lang') : input?.lang)
      if (!lang) return send(400, { error: 'Bad request' }, cors())
      if (audio) {
        if (!body.length) return send(400, { error: 'Bad request' }, cors())
        if (await overCap(site.siteId)) return
        const result = await keyed.transcribe(body, type.split(';')[0], lang)
        return 'error' in result ? send(FAILED[result.error], { error: result.error }, cors()) : send(200, result, cors())
      }
      const { text, utterance, page } = input
      if (route === 'translate') {
        if (typeof text !== 'string' || !text.trim() || text.length > MAX_SAY) return send(400, { error: 'Bad request' }, cors())
        if (await overCap(site.siteId)) return
        const result = await keyed.translate(text, lang, via)
        return 'error' in result ? send(FAILED[result.error], { error: result.error }, cors()) : send(200, result, cors())
      }
      if (route === 'tts') {
        if (typeof text !== 'string' || !text.trim() || text.length > MAX_SAY || !VOICED.includes(lang)) return send(400, { error: 'Bad request' }, cors())
        if (await overCap(site.siteId)) return
        // A voice and tone are used only when the bank allowed visitors to choose; anything else means the standard voice.
        const { speaker, tone } = input
        const picked = settings.voiceChoice && speakerOk(speaker) && toneOk(tone)
        const result = picked ? await keyed.speak(text, lang, speaker, tone) : await keyed.speak(text, lang)
        if ('error' in result) return send(FAILED[result.error], { error: result.error }, cors())
        res.writeHead(200, { ...headers, 'Cache-Control': 'no-store', 'Content-Type': result.type, ...cors() })
        return void res.end(result.audio)
      }
      const pack = await tenants.pack(site.siteId)
      if (typeof utterance !== 'string' || !utterance.trim() || utterance.length > MAX_ASK || !pack?.site) return send(400, { error: 'Bad request' }, cors())
      if (await overCap(site.siteId)) return
      const result = await keyed.understand(pack, utterance, page)
      return 'error' in result ? send(FAILED[result.error], { error: result.error }, cors()) : send(200, result, cors())
    }

    /** What the page is told: a keyed feature counts only when the bank turned it on and this server has its key. */
    const effective = (settings: NonNullable<Awaited<ReturnType<Tenants['settings']>>>) => ({ ...settings, sarvam: settings.sarvam && keyed.available().sarvam, ai: settings.ai && keyed.available().openrouter })

    const answer = (result: object) => ('error' in result ? ((result as { error: TenantError }).error === 'tooManyTries' ? tooMany(60) : send(STATUS[(result as { error: TenantError }).error], result)) : send(200, result))

    if (path === '/api/sathi/pair') {
      if (method !== 'POST') return send(405, { error: 'Method not allowed' })
      const body = await jsonBody()
      if (body === undefined) return
      const { code, origin: claimed } = (body ?? {}) as Record<string, unknown>
      answer(await tenants.pair(code, claimed, ip))
    } else if (path === '/api/sathi/token') {
      if (method !== 'POST') return send(405, { error: 'Method not allowed' })
      const body = await jsonBody()
      if (body === undefined) return
      const { siteId, stamp, body: signed, signature } = (body ?? {}) as Record<string, unknown>
      answer(await tenants.token(siteId, stamp, signed, signature))
    } else if (path === '/api/sathi/stt' || path === '/api/sathi/tts' || path === '/api/sathi/understand' || path === '/api/sathi/translate') {
      if (method === 'OPTIONS') send(204, undefined, (await tenants.knows(origin)) ? previewHeaders(origin) : {})
      else if (method !== 'POST') send(405, { error: 'Method not allowed' })
      else await keyedRoute(path.slice('/api/sathi/'.length))
    } else if (path === '/api/sathi/pack') {
      if (method === 'OPTIONS') {
        // The browser asks before sending the token, with no token yet: it is answered only for a connected bank's address.
        send(204, undefined, (await tenants.knows(origin)) ? previewHeaders(origin) : {})
      } else if (method !== 'GET') send(405, { error: 'Method not allowed' })
      else {
        const wait = site ? hit(`pack:${tokenKey}`, 30, 10) : 0
        if (wait) return tooMany(wait, cors())
        const pack = site && (await tenants.pack(site.siteId))
        if (!pack) await denied()
        else send(200, { pack, settings: effective((await tenants.settings(site!.siteId))!) }, cors())
      }
    } else send(404, { error: 'Not found' })
  }
}

/** For the request before the real one, which carries no token: the web address must be one a bank registered. */
function previewHeaders(origin: string | undefined): Record<string, string> {
  return origin ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'authorization, content-type', 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '600', Vary: 'Origin' } : {}
}
