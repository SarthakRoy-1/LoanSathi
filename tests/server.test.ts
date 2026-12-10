import { readFileSync } from 'node:fs'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp, HEADERS, resolveStatic } from '../server/app.ts'
import { ABOUT_DESCRIPTION, seo } from '../server/seo.ts'

describe('resolveStatic', () => {
  const root = join(tmpdir(), 'site')

  it('maps / to index.html', () => {
    expect(resolveStatic(root, '/')).toBe(join(root, 'index.html'))
  })

  it.each(['/../secret', '/%2e%2e/secret', '/%2e%2e%2f%2e%2e%2f.env', '/..%5c..%5c.env', '/%'])(
    'never leaves the root: %s',
    (url) => {
      const file = resolveStatic(root, url)
      expect(file === null || file.startsWith(root)).toBe(true)
    },
  )
})

describe('resolveStatic with a zero byte', () => {
  it('refuses it', () => {
    expect(resolveStatic(join(tmpdir(), 'site'), '/%00')).toBeNull()
  })
})

describe('hosted copy', () => {
  it('sends the same security headers as the Node server', () => {
    const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))
    const hosted = Object.fromEntries(config.headers[0].headers.map((h: { key: string; value: string }) => [h.key, h.value]))
    expect(hosted).toEqual(HEADERS)
  })
})

describe('search files', () => {
  it('names only the public page, and makes up no address when none is set', () => {
    const set = seo('https://sathi.example')
    expect(set.sitemap).toContain('<loc>https://sathi.example/about</loc>')
    expect(set.robots).toContain('Sitemap: https://sathi.example/sitemap.xml')
    expect(set.robots).not.toMatch(/Disallow: \/$/m)
    expect(seo()).toMatchObject({ sitemap: null, tags: [] })
    expect(readFileSync(new URL('../web/about.html', import.meta.url), 'utf8')).toContain(ABOUT_DESCRIPTION)
    expect(readFileSync(new URL('../web/index.html', import.meta.url), 'utf8')).toContain('content="noindex"')
  })
})

describe('server', () => {
  let dir: string
  let base: string
  let server: ReturnType<typeof createApp>

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'sathi-'))
    await writeFile(join(dir, 'index.html'), '<h1>ok</h1>')
    await writeFile(join(dir, 'about.html'), '<h1>about</h1>')
    server = createApp(dir)
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })

  afterAll(async () => {
    server.close()
    await rm(dir, { recursive: true, force: true })
  })

  it('serves the main page with security headers', async () => {
    const res = await fetch(base + '/')
    expect(res.status).toBe(200)
    expect(await res.text()).toContain('ok')
    expect(res.headers.get('content-security-policy')).toContain("default-src 'self'")
  })

  it('gives each page one address: /about serves, other spellings redirect', async () => {
    expect(await (await fetch(base + '/about')).text()).toContain('about')
    for (const [from, to] of [['/about.html', '/about'], ['/about/?a=1', '/about?a=1'], ['/index.html', '/']]) {
      const res = await fetch(base + from, { redirect: 'manual' })
      expect([res.status, res.headers.get('location')]).toEqual([308, to])
    }
    expect((await fetch(base + '/constructor', { redirect: 'manual' })).status).toBe(404)
  })

  it('returns 404 for a missing file and 405 for other methods', async () => {
    expect((await fetch(base + '/nope.js')).status).toBe(404)
    expect((await fetch(base + '/', { method: 'POST' })).status).toBe(405)
  })
})
