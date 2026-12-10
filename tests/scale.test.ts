// Making paid calls rare and running out of credit harmless: the server's caches, the circuit breaker, the kept bank rows,
// the cap reserved in blocks, who is asking, and how long files are cached. No real service is ever called.
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { afterEach, describe, expect, it } from 'vitest'
import { cacheFor, createApp } from '../server/app.ts'
import { lru } from '../server/cache.ts'
import { openDb } from '../server/db.ts'
import type { Db } from '../server/db.ts'
import { clientIp } from '../server/ip.ts'
import { openKeyed, REST_FAILING_MS, REST_REFUSED_MS } from '../server/keyed.ts'
import { limiter } from '../server/limiter.ts'
import { rateLimited } from '../server/limits.ts'
import { sathiApi } from '../server/sathiApi.ts'
import { KEEP_MS, openTenants, sign } from '../server/tenants.ts'
import { sitePack } from './sitePack.ts'

const ORIGIN = 'https://demo-bank.example'
const SETTINGS = { voice: true, lang: 'en', helpline: '', name: '', buttonSide: 'right', buttonOffset: 0, buttonDrag: false, voiceChoice: false, sarvam: true, ai: true }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

/** A database that counts what is asked of it. */
const counted = (db: Db) => {
  const seen = { reads: 0, writes: 0 }
  return {
    seen,
    db: {
      all: (sql: string, args?: never[]) => (sql.startsWith('INSERT INTO daily_use') ? seen.writes++ : seen.reads++, db.all(sql, args)),
      get: (sql: string, args?: never[]) => (seen.reads++, db.get(sql, args)),
      run: (sql: string, args?: never[]) => db.run(sql, args),
      batch: db.batch,
    } as Db,
  }
}

async function bank(db: Db, now?: () => number) {
  const tenants = openTenants(db, now)
  const { id } = (await tenants.add('Demo Bank', ORIGIN)) as { id: number }
  const { key } = (await tenants.pair((await tenants.newCode(id))!, ORIGIN)) as { key: string }
  await tenants.setPack(id, JSON.stringify(sitePack()))
  await tenants.setSettings(id, SETTINGS)
  const token = async () => {
    const stamp = String((now ?? Date.now)())
    return ((await tenants.token(id, stamp, '{}', sign(key, `${stamp}.{}`))) as { token: string }).token
  }
  return { tenants, id, key, token }
}

let close = () => {}
afterEach(() => close())

async function serve(upstream: (url: string) => Response, cap = 1000, hit = limiter()) {
  const seen: string[] = []
  const database = counted(await openDb({ DB_PATH: ':memory:' }))
  const made = await bank(database.db)
  const doFetch = (async (url: string) => (seen.push(String(url)), upstream(String(url)))) as unknown as typeof fetch
  const api = rateLimited(sathiApi(made.tenants, openKeyed({ openrouter: 'k', sarvam: 's' }, doFetch), cap, Date.now, hit))
  const server = createApp(tmpdir(), api)
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  close = () => void server.close()
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const token = await made.token()
  const say = (route: string, body: unknown) => fetch(`${base}/api/sathi/${route}`, { method: 'POST', headers: { 'content-type': 'application/json', origin: ORIGIN, authorization: `Bearer ${token}` }, body: JSON.stringify(body) })
  return { ...made, base, say, seen, database }
}
const model = () => json({ choices: [{ message: { content: JSON.stringify({ intent: 'help', lang: 'en' }) } }] })
const both = (url: string) => (url.includes('text-to-speech') ? json({ audios: ['QUJD'] }) : url.includes('/translate') ? json({ translated_text: 'ನಮಸ್ಕಾರ' }) : model())

describe('a repeated request is paid for once', () => {
  it('understand: same words on the same page in the same language, also with a daily cap already used up', async () => {
    const s = await serve(both, 1)
    const ask = (utterance: string, page = 'home') => s.say('understand', { utterance, lang: 'en', page })
    expect((await ask('I need some help')).status).toBe(200)
    expect(await (await ask('  i NEED some help! ')).json()).toMatchObject({ intent: 'help' })
    expect(s.seen).toHaveLength(1)
    // The cap (1) is used up: a new question is refused, a remembered one is still answered.
    expect((await ask('something new')).status).toBe(503)
    expect((await ask('I need some help')).status).toBe(200)
    expect(s.seen).toHaveLength(1)
  })

  it('understand: never remembers words with digits or naming a secret', async () => {
    const s = await serve(both)
    for (const utterance of ['send 500 to Ravi', 'send 500 to Ravi', 'my otp is not coming', 'my otp is not coming']) await s.say('understand', { utterance, lang: 'en', page: 'home' })
    expect(s.seen).toHaveLength(4)
  })

  it('tts and translate: kept unless the line has a figure or the page says it holds the customer\'s name', async () => {
    const s = await serve(both)
    const twice = async (route: string, body: object) => {
      const before = s.seen.length
      expect((await s.say(route, body)).status).toBe(200)
      expect((await s.say(route, body)).status).toBe(200)
      return s.seen.length - before
    }
    expect(await twice('tts', { text: 'Opening your cards.', lang: 'en' })).toBe(1)
    expect(await twice('tts', { text: 'Your balance is ₹5,000.', lang: 'en' })).toBe(2)
    expect(await twice('tts', { text: 'Hi Suchata!', lang: 'en', personal: true })).toBe(2)
    expect(await twice('translate', { text: 'Hello there', lang: 'kn' })).toBe(1)
    expect(await twice('translate', { text: 'Hello Suchata', lang: 'kn', personal: true })).toBe(2)
  })

  it('the cache is bounded and forgets after its time', () => {
    let t = 0
    const kept = lru<string>(3, 100, () => 1, () => t)
    for (const k of ['a', 'b', 'c']) kept.set(k, k)
    kept.get('a')
    kept.set('d', 'd')
    expect([kept.get('a'), kept.get('b'), kept.get('d')]).toEqual(['a', undefined, 'd'])
    t = 101
    expect(kept.get('a')).toBeUndefined()
  })
})

describe('circuit breaker', () => {
  it('after "out of credit" stops calling, answers at once and counts nothing', async () => {
    const s = await serve(() => json({ error: 'no credit' }, 402))
    expect((await s.say('understand', { utterance: 'first', lang: 'en' })).status).toBe(502)
    const writes = s.database.seen.writes
    for (const utterance of ['second', 'third']) {
      const answer = await s.say('understand', { utterance, lang: 'en' })
      expect(answer.status).toBe(503)
      expect(await answer.json()).toEqual({ error: 'unavailable' })
    }
    expect(s.seen).toHaveLength(1)
    expect(s.database.seen.writes).toBe(writes)
  })

  it('rests a service after repeated 429 or 5xx, then tries again, and leaves the other service alone', async () => {
    let t = 0
    let status = 500
    let calls = 0
    const keyed = openKeyed({ openrouter: 'k', sarvam: 's' }, (async () => (calls++, json({ audios: ['QUJD'] }, status))) as unknown as typeof fetch, 8000, () => t)
    for (let i = 0; i < 5; i++) await keyed.speak('hi', 'en')
    expect(keyed.resting()).toEqual({ sarvam: true, openrouter: false })
    expect(await keyed.speak('hi', 'en')).toEqual({ error: 'unavailable' })
    expect(calls).toBe(5)
    t += REST_FAILING_MS
    status = 200
    expect(await keyed.speak('hi', 'en')).toHaveProperty('audio')
    status = 401
    await keyed.speak('hi', 'en')
    t += REST_FAILING_MS
    expect(keyed.resting().sarvam).toBe(true)
    t += REST_REFUSED_MS
    expect(keyed.resting().sarvam).toBe(false)
  })
})

describe('bank rows kept in memory', () => {
  it('reads the database once for many requests, applies its own writes at once and another instance\'s within the time limit', async () => {
    let t = 1_000_000
    const shared = await openDb({ DB_PATH: ':memory:' })
    const mine = counted(shared)
    const a = await bank(mine.db, () => t)
    const b = openTenants(shared, () => t)
    const token = await a.token()
    const ask = async () => ((await a.tenants.check(token, ORIGIN)) ? [(await a.tenants.settings(a.id))!.ai, Boolean(await a.tenants.pack(a.id))] : null)
    await ask()
    const reads = mine.seen.reads
    for (let i = 0; i < 20; i++) await ask()
    expect(mine.seen.reads).toBe(reads)
    await a.tenants.setSettings(a.id, { ...SETTINGS, ai: false })
    expect(await ask()).toEqual([false, true])
    await b.disconnect(a.id)
    expect(await ask()).not.toBeNull()
    t += KEEP_MS + 1
    expect(await ask()).toBeNull()
  })

  it('still pairs and issues tokens at once when another instance did the pairing', async () => {
    let t = 1_000_000
    const db = await openDb({ DB_PATH: ':memory:' })
    const a = await bank(db, () => t)
    const b = openTenants(db, () => t)
    await a.token()
    const { key } = (await b.pair((await b.newCode(a.id))!, ORIGIN)) as { key: string }
    t += 6000
    const stamp = String(t)
    expect(await a.tenants.token(a.id, stamp, '{}', sign(key, `${stamp}.{}`))).toHaveProperty('token')
  })
})

describe('daily cap reserved in blocks', () => {
  it('writes about once per 10 calls and two instances together never pass the cap', async () => {
    const shared = await openDb({ DB_PATH: ':memory:' })
    const one = counted(shared)
    const two = counted(shared)
    const a = openTenants(one.db)
    const b = openTenants(two.db)
    let allowed = 0
    for (let i = 0; i < 100; i++) if (await (i % 2 ? a : b).underCap(1, '2026-12-10', 45)) allowed++
    expect(allowed).toBe(45)
    expect(one.seen.writes + two.seen.writes).toBeLessThanOrEqual(6)
    expect(await a.underCap(1, '2026-12-11', 45)).toBe(true)
    expect(await a.underCap(2, '2026-12-10', 0)).toBe(false)
    const burst = await Promise.all(Array.from({ length: 30 }, () => a.underCap(3, '2026-12-10', 12)))
    expect(burst.filter(Boolean)).toHaveLength(12)
  })
})

describe('who is asking cannot be chosen by the client', () => {
  const req = (headers: Record<string, string>) => ({ headers, socket: { remoteAddress: '10.0.0.1' } }) as never
  it('on Vercel uses only the header Vercel writes', () => {
    const spoofed = { 'x-forwarded-for': '6.6.6.6', 'x-vercel-forwarded-for': '203.0.113.7', 'x-real-ip': '203.0.113.7' }
    expect(clientIp(req(spoofed), { VERCEL: '1' })).toBe('203.0.113.7')
    expect(clientIp(req(spoofed), { VERCEL: '1', TRUST_PROXY: '1' })).toBe('203.0.113.7')
  })
  it('elsewhere ignores a made-up header, and behind a proxy takes what the proxy appended', () => {
    expect(clientIp(req({ 'x-forwarded-for': '6.6.6.6', 'x-real-ip': '6.6.6.6', 'x-vercel-forwarded-for': '6.6.6.6' }), {})).toBe('10.0.0.1')
    expect(clientIp(req({ 'x-forwarded-for': '6.6.6.6, 198.51.100.2' }), { TRUST_PROXY: '1' })).toBe('198.51.100.2')
  })
  it('counts one IPv6 /64 as one address', () => {
    expect(clientIp(req({ 'x-real-ip': '2001:db8:1:2:aaaa::1' }), { VERCEL: '1' })).toBe(clientIp(req({ 'x-real-ip': '2001:db8:1:2::ffff' }), { VERCEL: '1' }))
    expect(clientIp(req({ 'x-real-ip': '2001:db8:1:3::1' }), { VERCEL: '1' })).not.toBe(clientIp(req({ 'x-real-ip': '2001:db8:1:2::1' }), { VERCEL: '1' }))
  })
})

describe('ceilings', () => {
  it('asks the instance-wide ceiling before a paid call', async () => {
    const keys: string[] = []
    const s = await serve(both, 1000, (key) => (keys.push(key), key === 'paid' ? 7 : 0))
    expect((await s.say('understand', { utterance: 'anything', lang: 'en' })).status).toBe(429)
    expect(keys).toContain('paid')
    expect(s.seen).toHaveLength(0)
  })

  it('lets a bank\'s own server fetch hundreds of page tokens a minute from one address', async () => {
    const s = await serve(both)
    const statuses = new Set<number>()
    for (let i = 0; i < 200; i++) {
      const stamp = String(Date.now())
      statuses.add((await fetch(`${s.base}/api/sathi/token`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ siteId: s.id, stamp, body: '{}', signature: sign(s.key, `${stamp}.{}`) }) })).status)
    }
    expect([...statuses]).toEqual([200])
  })
})

describe('file caching', () => {
  it('keeps the large voice files for a week and checks sathi.js again soon', () => {
    expect(cacheFor('/voice/models/wespeaker/onnx/model.onnx')).toBe('public, max-age=604800')
    expect(cacheFor('/voice/ort/ort.wasm')).toBe('public, max-age=604800')
    expect(cacheFor('/sathi.js')).toBe('public, max-age=300, must-revalidate')
    expect(cacheFor('/voice/voice-model.js')).toBe('no-cache')
    expect(cacheFor('/')).toBe('no-cache')
  })
})
