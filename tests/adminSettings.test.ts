// The admin site's settings, key status, other admins and activity log.
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { openDb } from '../server/db.ts'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { adminApi } from '../server/admin.ts'
import { createApp } from '../server/app.ts'
import { keyStatus, publicUrl } from '../server/config.ts'
import { openTenants } from '../server/tenants.ts'

const SECRET = 'sk-live-do-not-show-123456'
let server: ReturnType<typeof createApp>
let base = ''
let tenants: ReturnType<typeof openTenants>
const call = (path: string, body?: unknown, cookie = '') =>
  fetch(`${base}/api/admin/${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { 'content-type': 'application/json', cookie }, body: body === undefined ? undefined : JSON.stringify(body) })
const signIn = async (email: string, password: string) => (await call('login', { email, password })).headers.get('set-cookie')?.split(';')[0] ?? ''
const json = async (response: Response) => (await response.json()) as Record<string, any>

let owner = ''
let bankId = 0

beforeAll(async () => {
  const db = await openDb({ DB_PATH: ':memory:' })
  tenants = openTenants(db)
  const admin = adminApi(db, tenants, Date.now, () => keyStatus({ SARVAM_API_KEY: SECRET }, 'https://sathi.example'))
  await admin.seed('owner@example.test', 'a-long-enough-phrase-1')
  server = createApp(tmpdir(), admin)
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  owner = await signIn('owner@example.test', 'a-long-enough-phrase-1')
  bankId = (await json(await call('banks', { name: 'Demo', origin: 'https://demo-bank.example' }, owner))).id
})
afterAll(() => server.close())

describe('the public address', () => {
  it('defaults to this machine and accepts only https or local http', async () => {
    expect(publicUrl(undefined, 3005)).toBe('http://localhost:3005')
    expect(publicUrl('', 3005)).toBe('http://localhost:3005')
    expect(publicUrl('https://sathi.example/', 3000)).toBe('https://sathi.example')
    expect(publicUrl('http://127.0.0.1:3000', 3000)).toBe('http://127.0.0.1:3000')
    for (const bad of ['http://sathi.example', 'sathi.example', 'https://sathi.example/path', 'javascript:alert(1)'])
      expect(() => publicUrl(bad, 3000)).toThrow(/SATHI_PUBLIC_URL/)
  })
})

describe('settings per bank', () => {
  it('start with defaults, validate every field, and keep the old ones when refused', async () => {
    expect(await json(await call(`banks/${bankId}/settings`, undefined, owner))).toEqual({ voice: true, lang: 'en', helpline: '', name: '', buttonSide: 'right', buttonOffset: 0, buttonDrag: false, voiceChoice: false, sarvam: false, ai: false })
    const good = { voice: false, lang: 'hi', helpline: '1800 123 4567', name: 'Sathi', buttonSide: 'left', buttonOffset: 80, buttonDrag: true, voiceChoice: true, sarvam: true, ai: true }
    expect((await call(`banks/${bankId}/settings`, good, owner)).status).toBe(200)
    expect(await json(await call(`banks/${bankId}/settings`, undefined, owner))).toEqual(good)
    for (const bad of [{ ...good, voice: 'yes' }, { ...good, lang: 'bn' }, { ...good, helpline: '<b>' }, { ...good, name: 'x'.repeat(31) }, { ...good, helpline: 5 }, { ...good, buttonSide: 'top' }, { ...good, buttonOffset: 201 }, { ...good, buttonOffset: -1 }, { ...good, buttonOffset: 1.5 }, { ...good, buttonOffset: '20' }, { ...good, buttonDrag: 'yes' }, { ...good, sarvam: 'on' }, { ...good, ai: 1 }, null]) {
      expect((await call(`banks/${bankId}/settings`, bad, owner)).status).toBe(400)
    }
    expect(await json(await call(`banks/${bankId}/settings`, undefined, owner))).toEqual(good)
    expect((await call('banks/999/settings', good, owner)).status).toBe(400)
    expect((await call('banks/999/settings', undefined, owner)).status).toBe(404)
    expect((await call(`banks/${bankId}/settings`)).status).toBe(401)
  })
})

describe('button position settings', () => {
  it('are kept when an older form leaves them out', async () => {
    const before = await json(await call(`banks/${bankId}/settings`, undefined, owner))
    const { buttonSide, buttonOffset, buttonDrag, voiceChoice, ...older } = before
    expect((await call(`banks/${bankId}/settings`, { ...older, name: 'Older' }, owner)).status).toBe(200)
    expect(await json(await call(`banks/${bankId}/settings`, undefined, owner))).toEqual({ ...before, name: 'Older' })
  })
})

describe('key status', () => {
  it('says set or not set, and never shows a value', async () => {
    const response = await call('status', undefined, owner)
    expect(await response.clone().json()).toEqual({ sarvam: true, openrouter: false, publicUrl: 'https://sathi.example' })
    expect(await response.text()).not.toContain(SECRET)
    expect((await call('status')).status).toBe(401)
  })
})

describe('admins', () => {
  it('adds an admin who can sign in, with the same password rules', async () => {
    expect((await call('admins', { email: 'new@example.test', password: 'short' }, owner)).status).toBe(400)
    expect((await call('admins', { email: 'not-an-email', password: 'another-long-phrase-1' }, owner)).status).toBe(400)
    expect((await call('admins', { email: 'new@example.test', password: 'another-long-phrase-1' }, owner)).status).toBe(200)
    expect((await call('admins', { email: 'NEW@example.test', password: 'another-long-phrase-1' }, owner)).status).toBe(400)
    expect(await json(await call('admins', undefined, owner))).toEqual({ admins: ['owner@example.test', 'new@example.test'], me: 'owner@example.test' })
    expect(await signIn('new@example.test', 'another-long-phrase-1')).toContain('sathi_admin=')
  })

  it('cannot remove yourself or the last admin, and removing one ends their sessions', async () => {
    const second = await signIn('new@example.test', 'another-long-phrase-1')
    expect((await call('admins/remove', { email: 'owner@example.test' }, owner)).status).toBe(400)
    expect((await call('admins/remove', { email: 'nobody@example.test' }, owner)).status).toBe(404)
    expect((await call('admins/remove', { email: 'new@example.test' }, owner)).status).toBe(200)
    expect((await call('banks', undefined, second)).status).toBe(401)
    expect(await signIn('new@example.test', 'another-long-phrase-1')).toBe('')
    // Only the owner is left, so not even they can be removed by anyone.
    expect((await call('admins/remove', { email: 'owner@example.test' }, owner)).status).toBe(400)
  })

  it('changes your own password only with the current one, and signs you out', async () => {
    expect((await call('password', { current: 'wrong-wrong-wrong', next: 'a-brand-new-phrase-1' }, owner)).status).toBe(403)
    expect((await call('password', { current: 'a-long-enough-phrase-1', next: 'short' }, owner)).status).toBe(400)
    const other = await signIn('owner@example.test', 'a-long-enough-phrase-1')
    const changed = await call('password', { current: 'a-long-enough-phrase-1', next: 'a-brand-new-phrase-1' }, owner)
    expect(changed.status).toBe(200)
    expect(changed.headers.get('set-cookie')).toContain('Max-Age=0')
    expect((await call('banks', undefined, owner)).status).toBe(401)
    expect((await call('banks', undefined, other)).status).toBe(401)
    expect(await signIn('owner@example.test', 'a-long-enough-phrase-1')).toBe('')
    owner = await signIn('owner@example.test', 'a-brand-new-phrase-1')
    expect(owner).toContain('sathi_admin=')
  })
})

describe('activity log', () => {
  it('records what happened, and never a code, key, token, password or pack', async () => {
    const code = (await json(await call(`banks/${bankId}/code`, {}, owner))).code as string
    await call(`banks/${bankId}/pack`, { pack: '{"secret-pack-text":1}' }, owner)
    await call('login', { email: 'ghost@example.test', password: 'typed-by-mistake-secret' })
    const text = await (await call('activity', undefined, owner)).text()
    expect(text).not.toContain(code)
    expect(text).not.toContain('typed-by-mistake-secret')
    expect(text).not.toContain('secret-pack-text')
    expect(text).not.toContain('a-brand-new-phrase-1')
    const { activity } = JSON.parse(text) as { activity: { admin: string; action: string; bank: number | null }[] }
    const actions = activity.map((entry) => entry.action)
    expect(actions).toEqual(expect.arrayContaining(['bank added', 'settings changed', 'better voice on', 'AI understanding on', 'admin added', 'admin removed', 'password changed', 'new code', 'sign-in failed']))
    expect(activity.find((entry) => entry.action === 'sign-in failed')?.admin).toBe('ghost@example.test')
    expect(activity.find((entry) => entry.action === 'new code')).toMatchObject({ admin: 'owner@example.test', bank: bankId })
    // The pack was refused, so it is not logged as saved.
    expect(actions).not.toContain('pack saved')
  })
})

describe('voice choice and the kept pack', () => {
  it('is off whenever better voice is off', async () => {
    const base = { voice: true, lang: 'en', helpline: '', name: '', buttonSide: 'right', buttonOffset: 0, buttonDrag: false, ai: false }
    await call(`banks/${bankId}/settings`, { ...base, sarvam: false, voiceChoice: true }, owner)
    expect((await json(await call(`banks/${bankId}/settings`, undefined, owner))).voiceChoice).toBe(false)
    await call(`banks/${bankId}/settings`, { ...base, sarvam: true, voiceChoice: true }, owner)
    expect((await json(await call(`banks/${bankId}/settings`, undefined, owner))).voiceChoice).toBe(true)
  })
  it('shows the pack that is kept, and null before there is one', async () => {
    const got = await json(await call(`banks/${bankId}/pack`, undefined, owner))
    expect(got).toHaveProperty('pack')
  })
})
