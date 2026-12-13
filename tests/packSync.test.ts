// A bank's own /journey.json replaces the held pack, but only when it is sound and has a site section.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { openDb } from '../server/db.ts'
import { openTenants, REFRESH_PACK_MS } from '../server/tenants.ts'
import { sitePack } from './sitePack.ts'

describe('keeping the pack up to date from the bank’s own site', () => {
  it('takes a changed sound file, keeps the old one otherwise, and asks only now and then', async () => {
    let time = 1_000_000
    let served = ''
    const asked: string[] = []
    const tenants = openTenants(await openDb({ DB_PATH: ':memory:' }), () => time, (async (url: string) => (asked.push(String(url)), new Response(served))) as unknown as typeof fetch)
    const { id } = (await tenants.add('Demo', 'https://demo-bank.example')) as { id: number }
    const first = sitePack()
    served = JSON.stringify(first)
    await tenants.refreshPack(id)
    expect(asked).toEqual(['https://demo-bank.example/journey.json'])
    expect((await tenants.pack(id))?.site?.forms?.length).toBe(first.site!.forms!.length)

    const changed = sitePack()
    changed.site!.pages[0].title.en = 'Renamed'
    served = JSON.stringify(changed)
    await tenants.refreshPack(id)
    expect(asked).toHaveLength(1)
    time += REFRESH_PACK_MS
    await tenants.refreshPack(id)
    expect((await tenants.pack(id))?.site?.pages[0].title.en).toBe('Renamed')

    for (const bad of ['not json', '{"journey":1}', readFileSync(new URL('./fixtures/journey.json', import.meta.url), 'utf8').replace('"site"', '"siteless"')]) {
      served = bad
      time += REFRESH_PACK_MS
      await tenants.refreshPack(id)
      expect((await tenants.pack(id))?.site?.pages[0].title.en).toBe('Renamed')
    }
  })
})

describe('when the pack was last uploaded and updated', () => {
  it('keeps the two times apart, for the admin’s list', async () => {
    let time = 1_000_000
    let served = JSON.stringify(sitePack())
    const tenants = openTenants(await openDb({ DB_PATH: ':memory:' }), () => time, (async () => new Response(served)) as unknown as typeof fetch)
    const { id } = (await tenants.add('Demo', 'https://demo-bank.example')) as { id: number }
    expect((await tenants.list())[0]).toMatchObject({ uploaded: null, updated: null })
    await tenants.setPack(id, served)
    expect((await tenants.list())[0]).toMatchObject({ uploaded: 1_000_000, updated: null })
    const changed = sitePack()
    changed.site!.pages[0].title.en = 'Renamed'
    served = JSON.stringify(changed)
    time += REFRESH_PACK_MS
    await tenants.refreshPack(id)
    expect((await tenants.list())[0]).toMatchObject({ uploaded: 1_000_000, updated: time })
  })
})
