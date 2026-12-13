// The admin side of Sathi: sign in, then manage banks (add, pairing code, disconnect, disable, pack, settings), admins and the activity log.
// Admins are kept with salted scrypt hashes; sessions are random tokens (only their hash is kept) stored in the database, so any server instance knows them.
import { clientIp } from './ip.ts'
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { openActivity } from './activity.ts'
import { readBody } from './body.ts'
import type { Db } from './db.ts'
import type { Tenants } from './tenants.ts'

const IDLE_MS = 15 * 60_000
const LOCK_MS = 15 * 60_000
const TRIES = 5
const MAX_BODY = 600_000
const MIN_PASSWORD = 12
const COST = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 }
const COOKIE = 'sathi_admin'
// Each hash takes about 128 MB, so only a few run at once.
const MOST_HASHING = 4

const sha = (text: string) => createHash('sha256').update(text).digest('hex')
const derive = (password: string, salt: Uint8Array) =>
  new Promise<Buffer>((resolve, reject) => scrypt(password, salt, 32, COST, (error, key) => (error ? reject(error) : resolve(key))))

export function adminApi(db: Db, tenants: Tenants, now: () => number = Date.now, status: () => object = () => ({})) {
  const activity = openActivity(db, now)
  const noSalt = randomBytes(16)
  // Per instance on purpose: it only bounds this instance's memory (about 128 MB each).
  let hashing = 0

  const hasAdmin = async () => Boolean(await db.get('SELECT 1 FROM admins'))

  /** The first admin comes from the server's own environment, never from a web page. Safe on every start: nothing happens once an admin exists, even when two instances start together. */
  async function seed(email: unknown, password: unknown) {
    if (typeof email !== 'string' || typeof password !== 'string' || !email.includes('@') || password.length < MIN_PASSWORD) return false
    if (await hasAdmin()) return false
    const salt = randomBytes(16)
    const made = await db.run('INSERT INTO admins (email, salt, hash) SELECT ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM admins)', [email.trim().toLowerCase(), salt, await derive(password, salt)])
    return made.changes === 1
  }

  /** True after too many wrong tries; or, during a flood of made-up names, after even one. Someone with no wrong try is never refused. */
  async function locked(key: string) {
    const t = now()
    const found = await db.get<{ count: number | null; total: number }>(
      'SELECT (SELECT count FROM login_failures WHERE key = ? AND until >= ?) AS count, (SELECT COUNT(*) FROM login_failures WHERE until >= ?) AS total', [key, t, t])
    // Only tries that ran out are forgotten; a flood of made-up names cannot undo a lock.
    const count = found?.count ?? 0
    return count >= TRIES || (count > 0 && (found?.total ?? 0) > 1000)
  }
  const failed = (key: string) => db.batch([
    ['DELETE FROM login_failures WHERE until < ?', [now()]],
    ['INSERT INTO login_failures (key, count, until) VALUES (?, 1, ?) ON CONFLICT (key) DO UPDATE SET count = count + 1, until = excluded.until', [key, now() + LOCK_MS]],
  ])

  async function login(email: unknown, password: unknown, from: string): Promise<string | 'wrong' | 'tooMany' | 'busy'> {
    if (typeof email !== 'string' || typeof password !== 'string' || password.length > 200) return 'wrong'
    const name = email.trim().toLowerCase().slice(0, 254)
    // The lock is on this address guessing this name, so a stranger who knows an admin's email cannot lock that admin out.
    const key = `${name}|${from}`
    // Busy is not a lock: nobody here has failed, so the person is told to try again in a moment, not to wait 15 minutes.
    if (hashing >= MOST_HASHING) return 'busy'
    if (await locked(key)) return 'tooMany'
    const row = await db.get<{ email: string; salt: Uint8Array; hash: Uint8Array }>('SELECT * FROM admins WHERE email = ?', [name])
    hashing++
    const hash = await derive(password, row?.salt ?? noSalt).finally(() => hashing--)
    if (!row || !timingSafeEqual(hash, row.hash)) {
      await failed(key)
      return 'wrong'
    }
    const token = randomBytes(32).toString('base64url')
    await db.batch([
      ['DELETE FROM login_failures WHERE key = ?', [key]],
      ['DELETE FROM sessions WHERE seen < ?', [now() - IDLE_MS]],
      ['INSERT INTO sessions (hash, email, seen) VALUES (?, ?, ?)', [sha(token), row.email, now()]],
    ])
    return token
  }

  /** Signs an admin out everywhere, e.g. after removal or a new password. */
  const endSessions = (email: string) => db.run('DELETE FROM sessions WHERE email = ?', [email])
  const validEmail = (email: unknown): email is string => typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())
  const COMMON = ['password', 'passw0rd', '123456', 'qwerty', 'letmein', 'iloveyou', 'welcome', 'admin', 'sathi']
  /** Long enough, and not built from a well-known word or from the person's own email name. */
  const goodPassword = (password: unknown, email = ''): password is string => {
    if (typeof password !== 'string' || password.length < MIN_PASSWORD || password.length > 200) return false
    const lower = password.toLowerCase()
    const own = email.toLowerCase().split('@')[0]
    return !COMMON.some((word) => lower.includes(word)) && !(own.length >= 4 && lower.includes(own))
  }
  const cookieToken = (req: IncomingMessage) => /(?:^|; )sathi_admin=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1]

  const who = async (req: IncomingMessage): Promise<string | null> => {
    const token = cookieToken(req)
    if (!token) return null
    const hash = sha(token)
    const session = await db.get<{ email: string; seen: number }>('SELECT email, seen FROM sessions WHERE hash = ?', [hash])
    if (!session) return null
    if (now() - session.seen > IDLE_MS) return await db.run('DELETE FROM sessions WHERE hash = ?', [hash]), null
    await db.run('UPDATE sessions SET seen = ? WHERE hash = ?', [now(), hash])
    return session.email
  }

  const handler = (req: IncomingMessage, res: ServerResponse, headers: Record<string, string>): boolean => {
    const path = (req.url ?? '').split('?')[0]
    if (!path.startsWith('/api/admin/')) return false
    const send = (status: number, body: unknown, extra: Record<string, string> = {}) => {
      res.writeHead(status, { ...headers, 'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8', ...extra })
      res.end(JSON.stringify(body))
    }
    route(req, path, send).catch((error) => {
      console.error('admin api error', (error as Error).name)
      if (!res.headersSent) send(500, { error: 'Something went wrong' })
    })
    return true
  }

  async function route(req: IncomingMessage, path: string, send: (status: number, body: unknown, extra?: Record<string, string>) => void) {
    const method = req.method ?? ''
    const cookie = (value: string, age: number) => ({ 'Set-Cookie': `${COOKIE}=${value}; HttpOnly; Secure; SameSite=Strict; Path=/api/admin; Max-Age=${age}` })
    /** The JSON body as an object, or null after answering with the reason it cannot be used. */
    const body = async (): Promise<Record<string, unknown> | null> => {
      // Same-site requests only: a JSON body cannot be sent by another site's form, and the cookie is SameSite=Strict.
      if (!req.headers['content-type']?.startsWith('application/json')) return send(415, { error: 'JSON only' }), null
      const raw = await readBody(req, MAX_BODY)
      if (!raw) return send(413, { error: 'Too large' }), null
      try {
        const parsed = raw.length ? JSON.parse(raw.toString('utf8')) : {}
        return typeof parsed === 'object' && parsed ? (parsed as Record<string, unknown>) : {}
      } catch {
        return send(400, { error: 'Bad request' }), null
      }
    }

    if (path === '/api/admin/login' && method === 'POST') {
      const input = await body()
      if (!input) return
      const { email, password } = input
      const result = await login(email, password, clientIp(req))
      if (result === 'tooMany') {
        if (typeof email === 'string') await activity.log(email.trim().toLowerCase(), 'sign-in refused')
        return send(429, { error: 'tooManyTries' })
      }
      if (result === 'busy') return send(503, { error: 'busy' })
      if (result === 'wrong') {
        if (typeof email === 'string') await activity.log(email.trim().toLowerCase(), 'sign-in failed')
        return send(401, { error: 'loginWrong' })
      }
      return send(200, { ok: true }, cookie(result, IDLE_MS / 1000))
    }
    const me = await who(req)
    if (!me) return send(401, { error: 'Sign in first' })

    const bank = /^\/api\/admin\/banks\/(\d+)\/(code|disconnect|disable|pack|settings|facts)$/.exec(path)
    if (path === '/api/admin/me' && method === 'GET') send(200, { ok: true })
    else if (path === '/api/admin/logout' && method === 'POST') {
      const token = cookieToken(req)
      if (token) await db.run('DELETE FROM sessions WHERE hash = ?', [sha(token)])
      send(200, { ok: true }, cookie('', 0))
    } else if (path === '/api/admin/banks' && method === 'GET') send(200, { banks: await tenants.list() })
    else if (path === '/api/admin/banks' && method === 'POST') {
      const input = await body()
      if (!input) return
      const added = await tenants.add(input.name, input.origin)
      if ('id' in added) await activity.log(me, 'bank added', added.id)
      send('error' in added ? 400 : 200, added)
    } else if (bank && method === 'GET' && bank[2] === 'pack') {
      // The pack now kept for this bank, so the admin can read it before changing it.
      if (!(await tenants.settings(Number(bank[1])))) return send(404, { error: 'No such bank' })
      const pack = await tenants.pack(Number(bank[1]))
      send(200, { pack: pack ? JSON.stringify(pack, null, 2) : null })
    } else if (bank && method === 'GET' && bank[2] === 'facts') {
      if (!(await tenants.settings(Number(bank[1])))) return send(404, { error: 'No such bank' })
      send(200, await tenants.facts(Number(bank[1])))
    } else if (bank && method === 'GET' && bank[2] === 'settings') {
      const settings = await tenants.settings(Number(bank[1]))
      send(settings ? 200 : 404, settings ?? { error: 'No such bank' })
    } else if (bank && method === 'POST') {
      const id = Number(bank[1])
      const [, , action] = bank
      if (action === 'code') {
        const code = await tenants.newCode(id)
        if (code) await activity.log(me, 'new code', id)
        // Shown once: only a hash is kept.
        send(code ? 200 : 404, code ? { code, minutes: 10 } : { error: 'No such bank' })
      } else if (action === 'pack') {
        const input = await body()
        if (!input) return
        const errors = typeof input.pack === 'string' ? await tenants.setPack(id, input.pack) : ['pack must be text']
        if (!errors.length) await activity.log(me, 'pack saved', id)
        send(errors.length ? 400 : 200, errors.length ? { errors } : { ok: true })
      } else if (action === 'facts') {
        const input = await body()
        if (!input) return
        const errors = typeof input.text === 'string' ? await tenants.setFacts(id, input.text) : ['text must be text']
        if (!errors.length) await activity.log(me, 'source of truth saved', id)
        send(errors.length ? 400 : 200, errors.length ? { errors } : { ok: true })
      } else if (action === 'settings') {
        const input = await body()
        if (!input) return
        const before = await tenants.settings(id)
        const errors = await tenants.setSettings(id, input)
        if (!errors.length) {
          const after = (await tenants.settings(id))!
          if (JSON.stringify(before) !== JSON.stringify(after)) await activity.log(me, 'settings changed', id)
          // The two switches that send speech or words to a third party get their own lines.
          if (before && before.sarvam !== after.sarvam) await activity.log(me, after.sarvam ? 'better voice on' : 'better voice off', id)
          if (before && before.ai !== after.ai) await activity.log(me, after.ai ? 'AI understanding on' : 'AI understanding off', id)
        }
        send(errors.length ? 400 : 200, errors.length ? { errors } : { ok: true })
      } else {
        if (!(await tenants.settings(id))) return send(404, { error: 'No such bank' })
        if (action === 'disconnect') await tenants.disconnect(id)
        else await tenants.disable(id)
        await activity.log(me, action === 'disconnect' ? 'disconnected' : 'disabled', id)
        send(200, { ok: true })
      }
    } else if (path === '/api/admin/status' && method === 'GET') send(200, status())
    else if (path === '/api/admin/activity' && method === 'GET') send(200, { activity: await activity.recent() })
    else if (path === '/api/admin/admins' && method === 'GET') {
      send(200, { admins: (await db.all<{ email: string }>('SELECT email FROM admins ORDER BY id')).map((a) => a.email), me })
    } else if (path === '/api/admin/admins' && method === 'POST') {
      const input = await body()
      if (!input) return
      const { email, password } = input
      if (!validEmail(email) || !goodPassword(password, email)) return send(400, { error: 'badAdmin' })
      const salt = randomBytes(16)
      // The UNIQUE email makes a repeat (or a race) change nothing.
      const added = await db.run('INSERT OR IGNORE INTO admins (email, salt, hash) VALUES (?, ?, ?)', [email.trim().toLowerCase(), salt, await derive(password, salt)])
      if (!added.changes) return send(400, { error: 'badAdmin' })
      await activity.log(me, 'admin added')
      send(200, { ok: true })
    } else if (path === '/api/admin/admins/remove' && method === 'POST') {
      const input = await body()
      if (!input) return
      const clean = typeof input.email === 'string' ? input.email.trim().toLowerCase() : ''
      // Never yourself, and never the last one: nobody could sign in afterwards. The count is checked inside the delete, so two removals at once cannot empty the table.
      if (clean === me) return send(400, { error: 'cannotRemove' })
      if (!(await db.run('DELETE FROM admins WHERE email = ? AND (SELECT COUNT(*) FROM admins) > 1', [clean])).changes) {
        const left = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM admins')
        return left!.n <= 1 ? send(400, { error: 'cannotRemove' }) : send(404, { error: 'No such admin' })
      }
      await endSessions(clean)
      await activity.log(me, 'admin removed')
      send(200, { ok: true })
    } else if (path === '/api/admin/password' && method === 'POST') {
      const input = await body()
      if (!input) return
      const { current, next } = input
      if (!goodPassword(next, me)) return send(400, { error: 'badAdmin' })
      if (await locked(me)) return send(429, { error: 'tooManyTries' })
      const row = (await db.get<{ salt: Uint8Array; hash: Uint8Array }>('SELECT * FROM admins WHERE email = ?', [me]))!
      if (typeof current !== 'string' || current.length > 200 || !timingSafeEqual(await derive(current, row.salt), row.hash)) {
        await failed(me)
        return send(403, { error: 'passwordWrong' })
      }
      await db.run('DELETE FROM login_failures WHERE key = ?', [me])
      const salt = randomBytes(16)
      await db.run('UPDATE admins SET salt = ?, hash = ? WHERE email = ?', [salt, await derive(next, salt), me])
      await endSessions(me)
      await activity.log(me, 'password changed')
      send(200, { ok: true }, cookie('', 0))
    } else send(404, { error: 'Not found' })
  }
  return Object.assign(handler, { seed, hasAdmin })
}
