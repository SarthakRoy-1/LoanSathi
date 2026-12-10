// The database adapter, and the state that must be shared by several server instances (two handles on one file stand in for them).
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { adminApi } from '../server/admin.ts'
import { openDb } from '../server/db.ts'
import { clientIp } from '../server/ip.ts'
import { openTenants } from '../server/tenants.ts'

const dir = mkdtempSync(join(tmpdir(), 'sathi-db-'))
const file = join(dir, 'x', 'sathi.db')
// Open handles keep the file locked on Windows, so cleaning up may fail; it is only a temp folder.
afterAll(() => { try { rmSync(dir, { recursive: true, force: true }) } catch { /* temp folder */ } })

describe('db adapter', () => {
  it('makes the tables, runs queries, and rolls a failed batch back', async () => {
    const db = await openDb({ DB_PATH: file })
    expect(await db.run("INSERT INTO meta (name, value) VALUES ('a', '1')")).toMatchObject({ changes: 1 })
    expect(await db.get<{ value: string }>('SELECT value FROM meta WHERE name = ?', ['a'])).toEqual({ value: '1' })
    expect(await db.all('SELECT * FROM meta WHERE name = ?', ['none'])).toEqual([])
    await expect(db.batch(["INSERT INTO meta (name, value) VALUES ('b', '2')", "INSERT INTO meta (name, value) VALUES ('a', 'again')"])).rejects.toThrow()
    expect(await db.get('SELECT 1 FROM meta WHERE name = ?', ['b'])).toBeUndefined()
    // Starting again on the same file is harmless.
    expect((await openDb({ DB_PATH: file })).get).toBeTypeOf('function')
  })

  it('returns blobs as bytes and RETURNING rows', async () => {
    const db = await openDb({ DB_PATH: ':memory:' })
    await db.run('INSERT INTO admins (email, salt, hash) VALUES (?, ?, ?)', ['a@b.test', new Uint8Array([1, 2]), new Uint8Array([3])])
    expect((await db.get<{ salt: Uint8Array }>('SELECT salt FROM admins'))!.salt).toEqual(new Uint8Array([1, 2]))
    expect(await db.all('INSERT INTO daily_use (bank_id, day, count) VALUES (1, \'d\', 1) RETURNING count')).toEqual([{ count: 1 }])
  })
})

describe('state shared by two instances', () => {
  it('shares the master secret, the daily count, wrong pairing codes and sign-ins', async () => {
    const [a, b] = [await openDb({ DB_PATH: file }), await openDb({ DB_PATH: file })]
    const [ta, tb] = [openTenants(a), openTenants(b)]
    const { id } = (await ta.add('Demo', 'https://demo.example')) as { id: number }
    const code = (await ta.newCode(id))!
    // Paired on b, with the key a would also work out; the code is spent once, for both.
    const paired = await tb.pair(code, 'https://demo.example')
    expect(paired).toMatchObject({ siteId: id })
    expect(await ta.pair(code, 'https://demo.example')).toEqual({ error: 'badCode' })
    expect(await ta.countUse(id, '2026-12-07')).toBe(1)
    expect(await tb.countUse(id, '2026-12-07')).toBe(2)
    expect(await tb.countUse(id, '2026-12-08')).toBe(1)
    for (let i = 0; i < 10; i++) await ta.pair('wrong', 'https://demo.example')
    expect(await tb.pair('wrong', 'https://demo.example')).toEqual({ error: 'tooManyTries' })

    const adminA = adminApi(a, ta)
    const adminB = adminApi(b, tb)
    expect(await adminA.seed('o@example.test', 'a-long-enough-password')).toBe(true)
    // A cold start of another instance (or the same one again) makes nobody new.
    expect(await adminB.seed('other@example.test', 'another-long-password')).toBe(false)
    expect(await adminA.seed('o@example.test', 'a-long-enough-password')).toBe(false)
  })
})

describe('client address', () => {
  const req = (forwarded?: string) => ({ headers: { 'x-forwarded-for': forwarded }, socket: { remoteAddress: '10.0.0.1' } }) as never
  it('trusts X-Forwarded-For only when TRUST_PROXY=1', () => {
    expect(clientIp(req('1.2.3.4, 10.0.0.9'), {})).toBe('10.0.0.1')
    // The client wrote the first value; our own proxy appended the last.
    expect(clientIp(req('1.2.3.4, 10.0.0.9'), { TRUST_PROXY: '1' })).toBe('10.0.0.9')
    expect(clientIp(req(), { TRUST_PROXY: '1' })).toBe('10.0.0.1')
  })
})
