// Page token refresh: only the bank's own address may be asked, a token is renewed before it runs out, and a 401 is retried once.
import { describe, expect, it } from 'vitest'
import { openCloud } from '../web/src/embed/cloud.ts'
import { REFRESH_AFTER_MS, sameOriginUrl, tokenSource } from '../web/src/embed/token.ts'

const ORIGIN = 'https://bank.example'
const reply = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

describe('the refresh address', () => {
  it('accepts the page\'s own origin and nothing else', () => {
    expect(sameOriginUrl('/api/sathi-token', ORIGIN)).toBe('https://bank.example/api/sathi-token')
    expect(sameOriginUrl('https://bank.example/t', ORIGIN)).toBe('https://bank.example/t')
    for (const bad of ['https://evil.example/t', '//evil.example/t', 'http://bank.example/t', 'https://bank.example.evil.example/t', 'https://bank.example@evil.example/t', 'javascript:alert(1)', '', undefined])
      expect(sameOriginUrl(bad, ORIGIN)).toBeNull()
  })
})

describe('keeping the token fresh', () => {
  it('keeps the first token when there is no address, and never fetches', async () => {
    let calls = 0
    const source = tokenSource('A', null, (async () => (calls++, reply(200, { token: 'B' }))) as typeof fetch, () => 1e9)
    expect(await source.get()).toBe('A')
    expect(await source.refresh()).toBe(false)
    expect(calls).toBe(0)
  })

  it('fetches a new token a little before the old one expires, not before', async () => {
    let clock = 0
    const asked: string[] = []
    const source = tokenSource('A', `${ORIGIN}/api/sathi-token`, (async (url: string) => (asked.push(url), reply(200, { url: 'x', token: 'B' }))) as unknown as typeof fetch, () => clock)
    clock = REFRESH_AFTER_MS - 1
    expect(await source.get()).toBe('A')
    clock = REFRESH_AFTER_MS + 1
    expect(await source.get()).toBe('B')
    expect(asked).toEqual([`${ORIGIN}/api/sathi-token`])
    expect(await source.get()).toBe('B')
    expect(asked).toHaveLength(1)
  })

  it('keeps the old token when the bank cannot give a new one', async () => {
    const source = tokenSource('A', `${ORIGIN}/t`, (async () => reply(401, { error: 'no' })) as typeof fetch, () => 1e9)
    expect(await source.get()).toBe('A')
    const broken = tokenSource('A', `${ORIGIN}/t`, (async () => { throw new Error('offline') }) as typeof fetch)
    expect(await broken.refresh()).toBe(false)
    const empty = tokenSource('A', `${ORIGIN}/t`, (async () => reply(200, { token: '' })) as typeof fetch)
    expect(await empty.refresh()).toBe(false)
  })

  it('on a 401 from Sathi, gets one new token and retries once, then gives up', async () => {
    const bearers: string[] = []
    const sathi = (async (_url: string, init: RequestInit) => {
      const auth = (init.headers as Record<string, string>).Authorization
      bearers.push(auth)
      return auth === 'Bearer B' ? reply(200, { intent: 'help' }) : reply(401)
    }) as unknown as typeof fetch
    const source = tokenSource('A', `${ORIGIN}/t`, (async () => reply(200, { token: 'B' })) as typeof fetch)
    expect(await openCloud('https://sathi.example', source, sathi).understand('x', 'en', 'home')).toBe('help')
    expect(bearers).toEqual(['Bearer A', 'Bearer B'])

    const always401 = tokenSource('A', `${ORIGIN}/t`, (async () => reply(200, { token: 'C' })) as typeof fetch)
    bearers.length = 0
    await expect(openCloud('https://sathi.example', always401, (async (_u: string, init: RequestInit) => (bearers.push((init.headers as Record<string, string>).Authorization), reply(401))) as unknown as typeof fetch).understand('x', 'en', 'home')).rejects.toThrow('401')
    expect(bearers).toEqual(['Bearer A', 'Bearer C'])
  })
})
