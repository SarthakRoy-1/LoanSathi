// What a bank's server and pages can ask of Sathi over HTTP: pair, get a page token, fetch the bank's pack.
import { readFileSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { openDb } from '../server/db.ts'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../server/app.ts'
import { sathiApi } from '../server/sathiApi.ts'
import { openTenants, sign } from '../server/tenants.ts'
import type { Pack } from '../web/src/journey.ts'
import { guard, isProtected } from '../web/src/sathi/guard.ts'

const pack: Pack = JSON.parse(readFileSync(new URL('../web/public/journey.json', import.meta.url), 'utf8'))
const ORIGIN = 'https://demo-bank.example'

describe('storing a bank pack', () => {
  const bank = async () => {
    const tenants = openTenants(await openDb({ DB_PATH: ':memory:' }))
    return { tenants, id: (await tenants.add('Demo Bank', ORIGIN) as { id: number }).id }
  }

  it('keeps a good pack and refuses a bad one with the reasons', async () => {
    const { tenants, id } = await bank()
    expect(await tenants.setPack(id, JSON.stringify(pack))).toEqual([])
    expect((await tenants.pack(id))?.app).toBe(pack.app)
    const broken = structuredClone(pack)
    broken.screens[0].fields.push({ ...broken.screens[0].fields[0], id: 'second' })
    expect((await tenants.setPack(id, JSON.stringify(broken))).join(' ')).toContain('needs exactly one button')
    // The refused pack changed nothing.
    expect((await tenants.pack(id))?.screens).toHaveLength(pack.screens.length)
    expect(await tenants.setPack(id, 'not json')).toEqual(['pack is not valid JSON'])
    expect(await tenants.setPack(id, 'x'.repeat(600_000))).toEqual(['pack is too large'])
    expect(await tenants.setPack(999, JSON.stringify(pack))).toEqual(['no such bank'])
  })

  it('never lets a pack unlock the never-list', async () => {
    const { tenants, id } = await bank()
    const risky = structuredClone(pack)
    const otp = risky.screens.flatMap((s) => s.fields).find((f) => f.id === 'otp')!
    otp.protected = false
    otp.actions = ['fill']
    expect(await tenants.setPack(id, JSON.stringify(risky))).toEqual([])
    // Accepted as data, but the guard still treats it as the user's alone.
    const stored = (await tenants.pack(id))!.screens.find((s) => s.fields.some((f) => f.id === 'otp'))!
    expect(isProtected(stored.fields.find((f) => f.id === 'otp')!)).toBe(true)
    expect(guard(stored, { fieldId: 'otp', action: 'fill', value: '123456' }, 'do').kind).toBe('highlight')
  })
})

describe('over HTTP', () => {
  let server: ReturnType<typeof createApp>
  let base = ''
  let tenants: ReturnType<typeof openTenants>
  let id = 0
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    fetch(`${base}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) })

  beforeAll(async () => {
    tenants = openTenants(await openDb({ DB_PATH: ':memory:' }))
    id = (await tenants.add('Demo Bank', ORIGIN) as { id: number }).id
    await tenants.setPack(id, JSON.stringify(pack))
    server = createApp(tmpdir(), sathiApi(tenants))
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })
  afterAll(() => server.close())

  it('pairs, gets a token, and fetches the pack from the registered address only', async () => {
    const code = (await tenants.newCode(id))!
    const paired = await post('/api/sathi/pair', { code, origin: ORIGIN })
    expect(paired.status).toBe(200)
    const { siteId, key } = await paired.json()
    expect(siteId).toBe(id)

    const stamp = String(Date.now())
    const body = '{}'
    const issued = await post('/api/sathi/token', { siteId, stamp, body, signature: sign(key, `${stamp}.${body}`) })
    expect(issued.status).toBe(200)
    const { token } = await issued.json()

    const asked = (origin: string, bearer = token) => fetch(`${base}/api/sathi/pack`, { headers: { origin, authorization: `Bearer ${bearer}` } })
    const good = await asked(ORIGIN)
    expect(good.status).toBe(200)
    expect(good.headers.get('access-control-allow-origin')).toBe(ORIGIN)
    const served = await good.json()
    expect(served.pack.app).toBe(pack.app)
    // The admin's settings travel with the pack.
    expect(served.settings).toEqual({ voice: true, lang: 'en', helpline: '', name: '', buttonSide: 'right', buttonOffset: 0, buttonDrag: false, voiceChoice: false, sarvam: false, ai: false })
    const other = await asked('https://lookalike.example')
    expect(other.status).toBe(401)
    expect(other.headers.get('access-control-allow-origin')).toBeNull()
    expect((await asked(ORIGIN, 'garbage')).status).toBe(401)
    expect((await fetch(`${base}/api/sathi/pack`, { headers: { origin: ORIGIN } })).status).toBe(401)
  })

  it('answers the browser\'s question before a request, for the registered address only', async () => {
    const preflight = (origin: string) => fetch(`${base}/api/sathi/pack`, { method: 'OPTIONS', headers: { origin, 'access-control-request-method': 'GET', 'access-control-request-headers': 'authorization' } })
    const good = await preflight(ORIGIN)
    expect(good.status).toBe(204)
    expect(good.headers.get('access-control-allow-origin')).toBe(ORIGIN)
    expect(good.headers.get('access-control-allow-headers')).toContain('authorization')
    expect((await preflight('https://lookalike.example')).headers.get('access-control-allow-origin')).toBeNull()
  })

  it('answers 401, not an error, to a missing or malformed page token', async () => {
    for (const authorization of [undefined, 'Bearer', 'Bearer abc', 'Bearer abc.def', 'Bearer x.y.z.w', 'Bearer 1.1.1.']) {
      const headers: Record<string, string> = { origin: ORIGIN }
      if (authorization) headers.authorization = authorization
      expect((await fetch(`${base}/api/sathi/pack`, { headers })).status).toBe(401)
    }
  })

  it('refuses a wrong code, a wrong signature and unknown routes', async () => {
    expect((await post('/api/sathi/pair', { code: 'nope', origin: ORIGIN })).status).toBe(400)
    expect((await post('/api/sathi/token', { siteId: id, stamp: String(Date.now()), body: '{}', signature: 'bad' })).status).toBe(401)
    expect((await fetch(`${base}/api/sathi/nothing`)).status).toBe(404)
    expect((await fetch(`${base}/api/sathi/pair`)).status).toBe(405)
  })
})
