// Rate limits: the token bucket itself, and over HTTP that the paid routes refuse the one page that goes over while other pages still pass.
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../server/app.ts'
import { openDb } from '../server/db.ts'
import { openKeyed } from '../server/keyed.ts'
import { limiter } from '../server/limiter.ts'
import { rateLimited, RATES, waitFor } from '../server/limits.ts'
import { sathiApi } from '../server/sathiApi.ts'
import { openTenants, sign } from '../server/tenants.ts'
import { Busy, openCloud } from '../web/src/embed/cloud.ts'
import { sitePack } from './sitePack.ts'

const ORIGIN = 'https://demo-bank.example'

describe('limiter', () => {
  it('lets a burst through, then refuses with the seconds to wait', () => {
    let t = 0
    const hit = limiter(() => t)
    for (let i = 0; i < 5; i++) expect(hit('a', 30, 5)).toBe(0)
    // 30 a minute is one every 2 seconds.
    expect(hit('a', 30, 5)).toBe(2)
  })

  it('earns tokens back over time, and never more than the burst', () => {
    let t = 0
    const hit = limiter(() => t)
    for (let i = 0; i < 5; i++) hit('a', 30, 5)
    expect(hit('a', 30, 5)).toBeGreaterThan(0)
    t += 2000
    expect(hit('a', 30, 5)).toBe(0)
    expect(hit('a', 30, 5)).toBeGreaterThan(0)
    t += 3_600_000
    for (let i = 0; i < 5; i++) expect(hit('a', 30, 5)).toBe(0)
    expect(hit('a', 30, 5)).toBeGreaterThan(0)
  })

  it('counts keys separately', () => {
    const hit = limiter(() => 0)
    for (let i = 0; i < 3; i++) hit('a', 60, 3)
    expect(hit('a', 60, 3)).toBeGreaterThan(0)
    expect(hit('b', 60, 3)).toBe(0)
  })

  it('stays bounded when keys keep coming', () => {
    let t = 0
    const hit = limiter(() => t, 10)
    for (let i = 0; i < 100; i++) hit(`k${i}`, 60, 1)
    t += 200_000
    expect(hit('k1', 60, 1)).toBe(0)
  })
})

describe('waitFor', () => {
  it('lets a bank server fetch many tokens from one address, but not hammer the other routes', () => {
    const hit = limiter(() => 0)
    for (let i = 0; i < 900; i++) expect(waitFor(hit, '/api/sathi/token', '1.1.1.1')).toBe(0)
    expect(waitFor(hit, '/api/sathi/pair', '1.1.1.1')).toBe(0)
    let refused = 0
    for (let i = 0; i < 200; i++) refused += waitFor(hit, '/api/sathi/pack', '2.2.2.2') ? 1 : 0
    expect(refused).toBeGreaterThan(0)
  })
})

describe('over HTTP', () => {
  let server: ReturnType<typeof createApp>
  let base = ''
  let tokens: string[] = []
  const post = (path: string, token: string, body: unknown = { utterance: 'what is my balance', lang: 'en', page: 'home' }) =>
    fetch(`${base}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', origin: ORIGIN, authorization: `Bearer ${token}` }, body: JSON.stringify(body) })

  beforeAll(async () => {
    const tenants = openTenants(await openDb({ DB_PATH: ':memory:' }))
    const { id } = (await tenants.add('Demo Bank', ORIGIN)) as { id: number }
    const { key } = (await tenants.pair((await tenants.newCode(id))!, ORIGIN)) as { key: string }
    await tenants.setPack(id, JSON.stringify(sitePack()))
    await tenants.setSettings(id, { voice: true, lang: 'en', helpline: '', name: '', buttonSide: 'right', buttonOffset: 0, buttonDrag: false, voiceChoice: false, sarvam: false, ai: true })
    for (let i = 0; i < 2; i++) {
      await new Promise((r) => setTimeout(r, 5))
      const stamp = String(Date.now())
      tokens.push(((await tenants.token(id, stamp, '{}', sign(key, `${stamp}.{}`))) as { token: string }).token)
    }
    const model = async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ intent: 'unknown', lang: 'en' }) } }] }), { status: 200 })
    // Per address limits are left generous here so the per-token limit is what is tested.
    const api = rateLimited(sathiApi(tenants, openKeyed({ openrouter: 'k' }, model as unknown as typeof fetch), 10_000))
    server = createApp(tmpdir(), api)
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })
  afterAll(() => server.close())

  it('answers the call after a page token has used its burst with 429 and Retry-After, while another token still passes', async () => {
    const statuses: number[] = []
    // A new question each time: a repeated one is answered from memory and costs (and counts) nothing.
    for (let i = 0; i < 12; i++) statuses.push((await post('/api/sathi/understand', tokens[0], { utterance: `question ${i}`, lang: 'en', page: 'home' })).status)
    // Burst of 10, then refused.
    expect(statuses.slice(0, 10).every((s) => s === 200)).toBe(true)
    expect(statuses.slice(10)).toEqual([429, 429])
    const refused = await post('/api/sathi/understand', tokens[0])
    expect(refused.status).toBe(429)
    expect(Number(refused.headers.get('retry-after'))).toBeGreaterThan(0)
    expect(refused.headers.get('access-control-allow-origin')).toBe(ORIGIN)
    expect(await refused.json()).toMatchObject({ error: 'tooManyTries' })
    expect((await post('/api/sathi/understand', tokens[1])).status).toBe(200)
  })

  it('limits an address on every route, including the admin sign-in, and each refusal says when to come back', async () => {
    // All of these come from 127.0.0.1: the sign-in allows a burst of 5.
    const login = () => fetch(`${base}/api/admin/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'a@b.co', password: 'x'.repeat(12) }) })
    const seen: number[] = []
    for (let i = 0; i < RATES.login[1] + 2; i++) seen.push((await login()).status)
    expect(seen.slice(RATES.login[1])).toEqual([429, 429])
    const last = await login()
    expect(last.status).toBe(429)
    expect(Number(last.headers.get('retry-after'))).toBeGreaterThan(0)
    expect(seen.slice(0, RATES.login[1]).every((s) => s !== 429)).toBe(true)
  })
})

describe('the page on a 429', () => {
  it('throws Busy and does not ask again until Retry-After has passed', async () => {
    let asked = 0
    const fake = (async () => (asked++, new Response('{}', { status: 429, headers: { 'Retry-After': '30' } }))) as typeof fetch
    const cloud = openCloud('', 'tok', fake)
    await expect(cloud.understand('hi', 'en', 'home')).rejects.toBeInstanceOf(Busy)
    await expect(cloud.tts('hi', 'en')).rejects.toBeInstanceOf(Busy)
    expect(asked).toBe(1)
  })
})
