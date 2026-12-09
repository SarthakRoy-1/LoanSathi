// Fixes from the 2026-12-08 test pass (TestReport-2026-12-08.md): token renewal, pairing limits, names, admin rules, the model asked twice.
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { adminApi } from '../server/admin.ts'
import { createApp } from '../server/app.ts'
import { openDb } from '../server/db.ts'
import { openKeyed } from '../server/keyed.ts'
import { sathiApi } from '../server/sathiApi.ts'
import { openTenants } from '../server/tenants.ts'
import { REFRESH_BEFORE_EXPIRY_MS, tokenSource } from '../web/src/embed/token.ts'
import { sitePack } from './sitePack.ts'

const ORIGIN = 'https://demo-bank.example'
const reply = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

describe('S-01: a token is renewed before its own expiry', () => {
  it('asks the bank for a new one when the one it holds runs out within 2.5 minutes, even if it is young', async () => {
    let clock = 1_000_000
    let asked = 0
    const soon = `1.1.${clock + REFRESH_BEFORE_EXPIRY_MS - 1000}.sig`
    const source = tokenSource(soon, '/t', (async () => (asked++, reply(200, { token: `1.1.${clock + 900_000}.fresh` }))) as typeof fetch, () => clock)
    expect(await source.get()).toBe(`1.1.${clock + 900_000}.fresh`)
    expect(asked).toBe(1)
    // The new one is good for a quarter of an hour: no more asking.
    await source.get()
    expect(asked).toBe(1)
  })

  it('does not ask again and again when the bank keeps giving an old token', async () => {
    let clock = 1_000_000
    let asked = 0
    const old = `1.1.${clock + 10_000}.sig`
    const source = tokenSource(old, '/t', (async () => (asked++, reply(200, { token: old }))) as typeof fetch, () => clock)
    for (let i = 0; i < 5; i++) await source.get()
    expect(asked).toBe(1)
    clock += 11_000
    await source.get()
    expect(asked).toBe(2)
  })
})

describe('S-01: a refused token still lets the page read the 401', () => {
  let server: ReturnType<typeof createApp>
  let base = ''
  beforeAll(async () => {
    const tenants = openTenants(await openDb({ DB_PATH: ':memory:' }))
    const { id } = (await tenants.add('Demo Bank', ORIGIN)) as { id: number }
    await tenants.pair((await tenants.newCode(id))!, ORIGIN)
    // An expired token, made by hand, for a connected bank.
    await tenants.setPack(id, JSON.stringify(sitePack()))
    server = createApp(tmpdir(), sathiApi(tenants))
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })
  afterAll(() => server.close())

  it('answers a connected bank\'s own address with CORS on a 401, and everyone else without', async () => {
    const ask = (path: string, origin: string, method = 'GET') => fetch(`${base}/api/sathi/${path}`, { method, headers: { origin, authorization: 'Bearer 1.1.1.bad', 'content-type': 'application/json' }, body: method === 'POST' ? '{}' : undefined })
    for (const [path, method] of [['pack', 'GET'], ['translate', 'POST'], ['tts', 'POST'], ['understand', 'POST'], ['stt?lang=en', 'POST']]) {
      const mine = await ask(path, ORIGIN, method)
      expect(mine.status).toBe(401)
      expect(mine.headers.get('access-control-allow-origin')).toBe(ORIGIN)
      const stranger = await ask(path, 'https://lookalike.example', method)
      expect(stranger.status).toBe(401)
      expect(stranger.headers.get('access-control-allow-origin')).toBeNull()
    }
  })
})

describe('S-13: pairing guesses are counted per address', () => {
  it('blocks the guessing address but not another bank pairing from somewhere else', async () => {
    const tenants = openTenants(await openDb({ DB_PATH: ':memory:' }))
    const { id } = (await tenants.add('Demo Bank', ORIGIN)) as { id: number }
    const code = (await tenants.newCode(id))!
    for (let i = 0; i < 10; i++) await tenants.pair(`guess-${i}`, ORIGIN, '203.0.113.9')
    expect(await tenants.pair('one-more', ORIGIN, '203.0.113.9')).toEqual({ error: 'tooManyTries' })
    expect(await tenants.pair(code, ORIGIN, '203.0.113.9')).toEqual({ error: 'tooManyTries' })
    expect(await tenants.pair(code, ORIGIN, '198.51.100.4')).toMatchObject({ siteId: id })
  })
})

describe('S-11: names in any Indian script', () => {
  it('accepts a Hindi, Kannada or Tamil name and helpline, still refuses markup', async () => {
    const tenants = openTenants(await openDb({ DB_PATH: ':memory:' }))
    const { id } = (await tenants.add('Demo Bank', ORIGIN)) as { id: number }
    const base = { voice: true, lang: 'en', helpline: '', buttonSide: 'right', buttonOffset: 0, buttonDrag: false, voiceChoice: false, sarvam: false, ai: false }
    for (const name of ['साथी', 'ಸಾಥಿ', 'தோழன்', 'Sathi 2']) expect(await tenants.setSettings(id, { ...base, name })).toEqual([])
    expect((await tenants.setSettings(id, { ...base, name: '<b>x</b>' })).length).toBeGreaterThan(0)
  })
})

describe('admin rules', () => {
  let server: ReturnType<typeof createApp>
  let base = ''
  let cookie = ''
  let bankId = 0
  const call = (path: string, body?: unknown) =>
    fetch(`${base}/api/admin/${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { 'content-type': 'application/json', cookie }, body: body === undefined ? undefined : JSON.stringify(body) })
  beforeAll(async () => {
    const db = await openDb({ DB_PATH: ':memory:' })
    const tenants = openTenants(db)
    const admin = adminApi(db, tenants)
    await admin.seed('owner@example.test', 'a-long-enough-phrase-1')
    server = createApp(tmpdir(), admin)
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    const login = await call('login', { email: 'owner@example.test', password: 'a-long-enough-phrase-1' })
    cookie = login.headers.get('set-cookie')!.split(';')[0]
    bankId = ((await (await call('banks', { name: 'Demo', origin: ORIGIN })).json()) as { id: number }).id
  })
  afterAll(() => server.close())

  it('S-33 and S-38: an admin email needs a dot in its domain, and the password may not hold a common word or the email name', async () => {
    expect((await call('admins', { email: 'a@b', password: 'Long-enough-phrase-9' })).status).toBe(400)
    expect((await call('admins', { email: 'new@example.test', password: 'my-password-is-long' })).status).toBe(400)
    expect((await call('admins', { email: 'newadmin@example.test', password: 'xx-newadmin-xx-77' })).status).toBe(400)
    expect((await call('admins', { email: 'new@example.test', password: 'Long-enough-phrase-9' })).status).toBe(200)
    expect((await call('password', { current: 'a-long-enough-phrase-1', next: 'owner-then-more-chars' })).status).toBe(400)
  })

  it('S-32: a bank that does not exist is a 404 for its pack and for disconnect and disable', async () => {
    expect((await call('banks/999/pack')).status).toBe(404)
    expect((await call('banks/999/disconnect', {})).status).toBe(404)
    expect((await call('banks/999/disable', {})).status).toBe(404)
    expect((await call(`banks/${bankId}/pack`)).status).toBe(200)
  })

  it('S-34: saving settings that did not change is not logged; a real change is; a refused sign-in is', async () => {
    const same = { voice: true, lang: 'en', helpline: '', name: '', buttonSide: 'right', buttonOffset: 0, buttonDrag: false, voiceChoice: false, sarvam: false, ai: false }
    const count = async () => (((await (await call('activity')).json()) as { activity: { action: string }[] }).activity.filter((a) => a.action === 'settings changed').length)
    const before = await count()
    expect((await call(`banks/${bankId}/settings`, same)).status).toBe(200)
    expect(await count()).toBe(before)
    expect((await call(`banks/${bankId}/settings`, { ...same, helpline: '1800-123' })).status).toBe(200)
    expect(await count()).toBe(before + 1)
    for (let i = 0; i < 7; i++) await call('login', { email: 'lock@example.test', password: 'wrong-phrase-000' })
    const actions = (((await (await call('activity')).json()) as { activity: { action: string }[] }).activity).map((a) => a.action)
    expect(actions).toContain('sign-in refused')
  })
})

describe('S-10: the model is asked once more when it gives up on a non-English sentence', () => {
  const pack = sitePack()
  const model = (intent: string) => reply(200, { choices: [{ message: { content: JSON.stringify({ intent, lang: 'kn' }) } }] })
  it('uses the second answer, but never asks twice for plain English or when the first answer was good', async () => {
    let calls = 0
    const answers = ['unknown', 'read:#balance']
    const keyed = openKeyed({ openrouter: 'k' }, (async () => model(answers[calls++])) as typeof fetch)
    expect(await keyed.understand(pack, 'ನನ್ನ ಬ್ಯಾಲೆನ್ಸ್ ಎಷ್ಟು', 'home')).toMatchObject({ intent: 'read:#balance' })
    expect(calls).toBe(2)

    calls = 0
    const english = openKeyed({ openrouter: 'k' }, (async () => (calls++, model('unknown'))) as typeof fetch)
    expect(await english.understand(pack, 'tell me a joke', 'home')).toMatchObject({ intent: 'unknown' })
    expect(calls).toBe(1)

    calls = 0
    const good = openKeyed({ openrouter: 'k' }, (async () => (calls++, model('read:#balance'))) as typeof fetch)
    await good.understand(pack, 'ನನ್ನ ಬ್ಯಾಲೆನ್ಸ್', 'home')
    expect(calls).toBe(1)
  })
})


describe('decimals in a spoken or typed amount', () => {
  it('refuses 100.50 instead of reading it as 100', async () => {
    const { parseAmount } = await import('../web/src/sathi/numbers.ts')
    for (const text of ['100.50', '1000.5', '१००.५०']) expect(parseAmount(text)).toBeNull()
    expect(parseAmount('1,000')).toBe(1000)
    expect(parseAmount('100')).toBe(100)
  })
})

describe('the name Sathi is respelled for the voice', () => {
  it('says साथी in each language own script, and changes nothing else', async () => {
    const { forVoice } = await import('../web/src/sathi/speech.ts')
    expect(forVoice('Hello, I am Sathi.', 'hi')).toBe('Hello, I am साथी.')
    expect(forVoice('Hello, I am Sathi.', 'en')).toBe('Hello, I am Saathi.')
    expect(forVoice('Sathi ಹೇಳಿ', 'kn')).toBe('ಸಾಥಿ ಹೇಳಿ')
    expect(forVoice('Sathi ப', 'ta')).toContain('சாத்தி')
    expect(forVoice('Sathi', 'xx')).toBe('Sathi')
    expect(forVoice('Mathisha', 'hi')).toBe('Mathisha')
  })
})
