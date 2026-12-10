// The admin API: sign in first, then manage banks. Only the server's own .env makes the first admin.
import { readFileSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { openDb } from '../server/db.ts'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { adminApi } from '../server/admin.ts'
import { createApp } from '../server/app.ts'
import { openTenants } from '../server/tenants.ts'

const pack = readFileSync(new URL('./fixtures/journey.json', import.meta.url), 'utf8')
let server: ReturnType<typeof createApp>
let base = ''
let cookie = ''
const call = (path: string, body?: unknown, headers: Record<string, string> = {}) =>
  fetch(`${base}/api/admin/${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { 'content-type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) })

beforeAll(async () => {
  const db = await openDb({ DB_PATH: ':memory:' })
  const admin = adminApi(db, openTenants(db))
  expect(await admin.seed('Owner@Example.test', 'short')).toBe(false)
  expect(await admin.seed('Owner@Example.test', 'a-long-enough-phrase-1')).toBe(true)
  // Only the first admin is ever made this way.
  expect(await admin.seed('other@example.test', 'another-long-phrase-1')).toBe(false)
  server = createApp(tmpdir(), admin)
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
afterAll(() => server.close())

describe('admin API', () => {
  it('refuses everything before sign-in, and a wrong password', async () => {
    expect((await call('banks')).status).toBe(401)
    expect((await call('login', { email: 'owner@example.test', password: 'wrong-password-here' })).status).toBe(401)
    expect((await call('login', { email: 'nobody@example.test', password: 'wrong-password-here' })).status).toBe(401)
  })

  it('signs in with a cookie the page cannot read, then manages a bank', async () => {
    const login = await call('login', { email: 'owner@example.test', password: 'a-long-enough-phrase-1' })
    expect(login.status).toBe(200)
    const set = login.headers.get('set-cookie')!
    expect(set).toContain('HttpOnly')
    expect(set).toContain('Secure')
    expect(set).toContain('SameSite=Strict')
    cookie = set.split(';')[0]
    const as = { cookie }

    expect((await call('banks', { name: 'Demo', origin: 'not-a-url' }, as)).status).toBe(400)
    const added = await call('banks', { name: 'Demo', origin: 'https://demo-bank.example' }, as)
    const { id } = await added.json()
    const code = await (await call(`banks/${id}/code`, {}, as)).json()
    expect(code.code.length).toBeGreaterThan(20)
    expect((await call('banks/999/code', {}, as)).status).toBe(404)

    const bad = await call(`banks/${id}/pack`, { pack: '{}' }, as)
    expect(bad.status).toBe(400)
    expect((await call(`banks/${id}/pack`, { pack }, as)).status).toBe(200)
    expect((await call(`banks/${id}/disable`, {}, as)).status).toBe(200)
    const listed = await (await call('banks', undefined, as)).json()
    expect(listed.banks[0]).toMatchObject({ name: 'Demo', status: 'disabled' })
    // The page can never see the code again: only a hash is kept.
    expect(JSON.stringify(listed)).not.toContain(code.code)

    expect((await call('logout', {}, as)).status).toBe(200)
    expect((await call('banks', undefined, as)).status).toBe(401)
  })

  it('locks after repeated wrong passwords, and made-up names cannot undo the lock', async () => {
    for (let i = 0; i < 5; i++) await call('login', { email: 'owner@example.test', password: `wrong-password-${i}` })
    await Promise.all(Array.from({ length: 30 }, (_, i) => call('login', { email: `x${i}@example.test`, password: 'nope-nope-nope' })))
    expect((await call('login', { email: 'owner@example.test', password: 'a-long-enough-phrase-1' })).status).toBe(429)
  })

  it('locks only the address that guessed, so a stranger cannot lock the admin out', async () => {
    process.env.TRUST_PROXY = '1'
    try {
      const from = (ip: string, password: string) => call('login', { email: 'owner@example.test', password }, { 'x-forwarded-for': ip })
      for (let i = 0; i < 5; i++) expect((await from('203.0.113.9', `wrong-password-${i}`)).status).toBe(401)
      expect((await from('203.0.113.9', 'a-long-enough-phrase-1')).status).toBe(429)
      expect((await from('198.51.100.7', 'a-long-enough-phrase-1')).status).toBe(200)
    } finally {
      delete process.env.TRUST_PROXY
    }
  })
})
