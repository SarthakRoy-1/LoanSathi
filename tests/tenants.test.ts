// Banks that Sathi serves: one-time pairing code, then a key only that bank's server holds, then short-lived page tokens.
import { openDb } from '../server/db.ts'
import { describe, expect, it } from 'vitest'
import { openTenants, sign } from '../server/tenants.ts'

const ORIGIN = 'https://demo-bank.example'
const setup = async () => {
  let time = 1_000_000
  const tenants = openTenants(await openDb({ DB_PATH: ':memory:' }), () => time)
  return { tenants, tick: (ms: number) => (time += ms), now: () => time }
}

describe('adding a bank', () => {
  it('takes a name and a web address, and nothing else', async () => {
    const { tenants } = await setup()
    expect(await tenants.add('Demo Bank', ORIGIN)).toMatchObject({ id: expect.any(Number) })
    for (const origin of ['demo-bank.example', 'javascript:alert(1)', 'https://demo-bank.example/path', 'ftp://x.example', 'http://demo-bank.example'])
      expect(await tenants.add('X', origin)).toEqual({ error: 'badOrigin' })
    expect(await tenants.add('', ORIGIN)).toEqual({ error: 'badName' })
    // Plain http is for the machine's own demos only.
    expect(await tenants.add('Local', 'http://localhost:3001')).toMatchObject({ id: expect.any(Number) })
    // A pasted trailing slash is the same address, so it is kept without it and counts as taken.
    expect(await tenants.add('Slash', 'https://slash.example/')).toMatchObject({ id: expect.any(Number) })
    expect((await tenants.list()).at(-1)).toMatchObject({ origin: 'https://slash.example' })
    expect(await tenants.add('Again', 'https://slash.example')).toEqual({ error: 'badOrigin' })
  })
})

describe('pairing', () => {
  it('pairs once with the code, from the registered address, and gives a key', async () => {
    const { tenants } = await setup()
    const { id } = await tenants.add('Demo Bank', ORIGIN) as { id: number }
    const code = (await tenants.newCode(id))!
    expect(code.length).toBeGreaterThan(20)
    const paired = await tenants.pair(code, ORIGIN)
    expect(paired).toMatchObject({ siteId: id, key: expect.any(String) })
    expect((await tenants.list())[0]).toMatchObject({ status: 'connected' })
    // The code is spent.
    expect(await tenants.pair(code, ORIGIN)).toEqual({ error: 'badCode' })
  })

  it('refuses a wrong code, another address, and an old code', async () => {
    const { tenants, tick } = await setup()
    const { id } = await tenants.add('Demo Bank', ORIGIN) as { id: number }
    const code = (await tenants.newCode(id))!
    expect(await tenants.pair('not-the-code', ORIGIN)).toEqual({ error: 'badCode' })
    expect(await tenants.pair(code, 'https://lookalike.example')).toEqual({ error: 'badCode' })
    // A wrong address does not spend the code.
    tick(11 * 60_000)
    expect(await tenants.pair(code, ORIGIN)).toEqual({ error: 'badCode' })
  })

  it('keeps only a hash of the code', async () => {
    const db = await openDb({ DB_PATH: ':memory:' })
    const tenants = openTenants(db)
    const { id } = await tenants.add('Demo Bank', ORIGIN) as { id: number }
    const code = (await tenants.newCode(id))!
    expect(JSON.stringify(await db.all('SELECT * FROM banks'))).not.toContain(code)
  })

  it('stops guessing', async () => {
    const { tenants } = await setup()
    const { id } = await tenants.add('Demo Bank', ORIGIN) as { id: number }
    const code = (await tenants.newCode(id))!
    for (let i = 0; i < 10; i++) await tenants.pair(`guess-${i}`, ORIGIN)
    expect(await tenants.pair(code, ORIGIN)).toEqual({ error: 'tooManyTries' })
  })
})

describe('the bank server asks for a page token', () => {
  const paired = async () => {
    const kit = await setup()
    const { id } = await kit.tenants.add('Demo Bank', ORIGIN) as { id: number }
    const { key } = await kit.tenants.pair((await kit.tenants.newCode(id))!, ORIGIN) as { key: string }
    return { ...kit, id, key }
  }
  const ask = async (kit: Awaited<ReturnType<typeof paired>>, over: Partial<{ siteId: number; stamp: number; body: string; key: string }> = {}) => {
    const body = over.body ?? '{}'
    const stamp = over.stamp ?? kit.now()
    return kit.tenants.token(over.siteId ?? kit.id, String(stamp), body, sign(over.key ?? kit.key, `${stamp}.${body}`))
  }

  it('gives a token for a good signature, which works only from the registered address', async () => {
    const kit = await paired()
    const issued = await ask(kit) as { token: string }
    expect(issued.token).toEqual(expect.any(String))
    expect(await kit.tenants.check(issued.token, ORIGIN)).toMatchObject({ siteId: kit.id })
    expect(await kit.tenants.check(issued.token, 'https://lookalike.example')).toBeNull()
    expect(await kit.tenants.check('garbage', ORIGIN)).toBeNull()
  })

  it('refuses a wrong key, an old stamp and a body that was changed', async () => {
    const kit = await paired()
    expect(await ask(kit, { key: 'another-key' })).toEqual({ error: 'badSignature' })
    expect(await ask(kit, { stamp: kit.now() - 6 * 60_000 })).toEqual({ error: 'badSignature' })
    const stamp = kit.now()
    expect(await kit.tenants.token(kit.id, String(stamp), '{"x":1}', sign(kit.key, `${stamp}.{}`))).toEqual({ error: 'badSignature' })
    expect(await ask(kit, { siteId: 999 })).toEqual({ error: 'badSignature' })
  })

  it('lets a token run out', async () => {
    const kit = await paired()
    const { token } = await ask(kit) as { token: string }
    kit.tick(16 * 60_000)
    expect(await kit.tenants.check(token, ORIGIN)).toBeNull()
  })

  it('ends everything when the bank is disconnected, disabled or its key changed', async () => {
    const kit = await paired()
    const { token } = await ask(kit) as { token: string }
    await kit.tenants.disconnect(kit.id)
    expect(await kit.tenants.check(token, ORIGIN)).toBeNull()
    expect(await ask(kit)).toEqual({ error: 'badSignature' })
    // Pairing again gives a different key, so the old one is dead.
    const second = await kit.tenants.pair((await kit.tenants.newCode(kit.id))!, ORIGIN) as { key: string }
    expect(second.key).not.toBe(kit.key)
    expect(await ask(kit)).toEqual({ error: 'badSignature' })
    expect(await ask(kit, { key: second.key })).toMatchObject({ token: expect.any(String) })
    await kit.tenants.disable(kit.id)
    expect(await ask(kit, { key: second.key })).toEqual({ error: 'badSignature' })
    // A new code from the admin undoes a disable; the old key stays dead.
    const third = await kit.tenants.pair((await kit.tenants.newCode(kit.id))!, ORIGIN) as { key: string }
    expect((await kit.tenants.list())[0]).toMatchObject({ status: 'connected' })
    expect(await ask(kit, { key: second.key })).toEqual({ error: 'badSignature' })
    expect(await ask(kit, { key: third.key })).toMatchObject({ token: expect.any(String) })
  })
})
