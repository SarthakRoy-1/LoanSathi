// The admin side of Sathi: sign in, then manage banks (add, pairing code, disconnect, disable, pack, settings), admins and the activity log.
// Admins are kept with salted scrypt hashes; sessions are random tokens held in memory.
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { DatabaseSync } from 'node:sqlite'
import { openActivity } from './activity.ts'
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

export function adminApi(db: DatabaseSync, tenants: Tenants, now: () => number = Date.now, status: () => object = () => ({})) {
  db.exec('CREATE TABLE IF NOT EXISTS admins (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, salt BLOB NOT NULL, hash BLOB NOT NULL)')
  const activity = openActivity(db, now)
  // shortcut: sessions and failed tries live in memory, so a restart signs everyone out; keep them in the database for several servers.
  const sessions = new Map<string, { email: string; seen: number }>()
  const failures = new Map<string, { count: number; until: number }>()
  const noSalt = randomBytes(16)
  let hashing = 0

  /** The first admin comes from the server's own .env, never from a web page. */
  async function seed(email: unknown, password: unknown) {
    if (typeof email !== 'string' || typeof password !== 'string' || !email.includes('@') || password.length < MIN_PASSWORD) return false
    if ((db.prepare('SELECT COUNT(*) AS n FROM admins').get() as { n: number }).n) return false
    const salt = randomBytes(16)
    db.prepare('INSERT INTO admins (email, salt, hash) VALUES (?, ?, ?)').run(email.trim().toLowerCase(), salt, await derive(password, salt))
    return true
  }

  async function login(email: unknown, password: unknown): Promise<string | 'wrong' | 'tooMany'> {
    if (typeof email !== 'string' || typeof password !== 'string' || password.length > 200) return 'wrong'
    const key = email.trim().toLowerCase().slice(0, 254)
    let failed = failures.get(key)
    if (failed && failed.until < now()) failed = undefined
    if (failed && failed.count >= TRIES) return 'tooMany'
    // Forget only tries that ran out; clearing them all would let a flood of made-up names undo a lock.
    if (failures.size > 1000) for (const [name, entry] of failures) if (entry.until < now()) failures.delete(name)
    if (failures.size > 1000 || hashing >= MOST_HASHING) return 'tooMany'
    const row = db.prepare('SELECT * FROM admins WHERE email = ?').get(key) as { email: string; salt: Uint8Array; hash: Uint8Array } | undefined
    hashing++
    const hash = await derive(password, row?.salt ?? noSalt).finally(() => hashing--)
    if (!row || !timingSafeEqual(hash, row.hash)) {
      failures.set(key, { count: (failed?.count ?? 0) + 1, until: now() + LOCK_MS })
      return 'wrong'
    }
    failures.delete(key)
    for (const [hash, session] of sessions) if (now() - session.seen > IDLE_MS) sessions.delete(hash)
    const token = randomBytes(32).toString('base64url')
    sessions.set(sha(token), { email: row.email, seen: now() })
    return token
  }

  /** Signs an admin out everywhere, e.g. after removal or a new password. */
  const endSessions = (email: string) => { for (const [hash, session] of sessions) if (session.email === email) sessions.delete(hash) }
  const validEmail = (email: unknown): email is string => typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+$/.test(email)
  const goodPassword = (password: unknown): password is string => typeof password === 'string' && password.length >= MIN_PASSWORD && password.length <= 200

  const who = (req: IncomingMessage): string | null => {
    const token = /(?:^|; )sathi_admin=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1]
    const hash = token && sha(token)
    const session = hash ? sessions.get(hash) : undefined
    if (!hash || !session) return null
    if (now() - session.seen > IDLE_MS) return sessions.delete(hash), null
    session.seen = now()
    return session.email
  }

  const handler = (req: IncomingMessage, res: ServerResponse, headers: Record<string, string>): boolean => {
    const path = (req.url ?? '').split('?')[0]
    if (!path.startsWith('/api/admin/')) return false
    const send = (status: number, body: unknown, extra: Record<string, string> = {}) => {
      res.writeHead(status, { ...headers, 'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8', ...extra })
      res.end(JSON.stringify(body))
    }
    const method = req.method ?? ''
    const cookie = (value: string, age: number) => ({ 'Set-Cookie': `${COOKIE}=${value}; HttpOnly; Secure; SameSite=Strict; Path=/api/admin; Max-Age=${age}` })
    const body = (run: (input: Record<string, unknown>) => void | Promise<void>) => {
      // Same-site requests only: a JSON body cannot be sent by another site's form, and the cookie is SameSite=Strict.
      if (!req.headers['content-type']?.startsWith('application/json')) return send(415, { error: 'JSON only' })
      let text = ''
      let size = 0
      req.on('data', (chunk: Buffer) => {
        size += chunk.length
        if (size <= MAX_BODY) text += chunk
      })
      req.on('end', async () => {
        if (size > MAX_BODY) return send(413, { error: 'Too large' })
        try {
          const parsed = text ? JSON.parse(text) : {}
          await run(typeof parsed === 'object' && parsed ? (parsed as Record<string, unknown>) : {})
        } catch (error) {
          if (error instanceof SyntaxError) return send(400, { error: 'Bad request' })
          console.error('admin api error', (error as Error).name)
          send(500, { error: 'Something went wrong' })
        }
      })
    }

    if (path === '/api/admin/login' && method === 'POST') {
      body(async ({ email, password }) => {
        const result = await login(email, password)
        if (result === 'tooMany') return send(429, { error: 'tooManyTries' })
        if (result === 'wrong') {
          if (typeof email === 'string') activity.log(email.trim().toLowerCase(), 'sign-in failed')
          return send(401, { error: 'loginWrong' })
        }
        send(200, { ok: true }, cookie(result, IDLE_MS / 1000))
      })
      return true
    }
    const me = who(req)
    if (!me) return send(401, { error: 'Sign in first' }), true

    const bank = /^\/api\/admin\/banks\/(\d+)\/(code|disconnect|disable|pack|settings)$/.exec(path)
    if (path === '/api/admin/me' && method === 'GET') send(200, { ok: true })
    else if (path === '/api/admin/logout' && method === 'POST') {
      const token = /(?:^|; )sathi_admin=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1]
      if (token) sessions.delete(sha(token))
      send(200, { ok: true }, cookie('', 0))
    } else if (path === '/api/admin/banks' && method === 'GET') send(200, { banks: tenants.list() })
    else if (path === '/api/admin/banks' && method === 'POST') {
      body(({ name, origin }) => {
        const added = tenants.add(name, origin)
        if ('id' in added) activity.log(me, 'bank added', added.id)
        send('error' in added ? 400 : 200, added)
      })
    } else if (bank && method === 'GET' && bank[2] === 'settings') {
      const settings = tenants.settings(Number(bank[1]))
      send(settings ? 200 : 404, settings ?? { error: 'No such bank' })
    } else if (bank && method === 'POST') {
      const id = Number(bank[1])
      const [, , action] = bank
      if (action === 'code') {
        const code = tenants.newCode(id)
        if (code) activity.log(me, 'new code', id)
        // Shown once: only a hash is kept.
        send(code ? 200 : 404, code ? { code, minutes: 10 } : { error: 'No such bank' })
      } else if (action === 'pack') {
        body(({ pack }) => {
          const errors = typeof pack === 'string' ? tenants.setPack(id, pack) : ['pack must be text']
          if (!errors.length) activity.log(me, 'pack saved', id)
          send(errors.length ? 400 : 200, errors.length ? { errors } : { ok: true })
        })
      } else if (action === 'settings') {
        body((input) => {
          const before = tenants.settings(id)
          const errors = tenants.setSettings(id, input)
          if (!errors.length) {
            activity.log(me, 'settings changed', id)
            // The two switches that send speech or words to a third party get their own lines.
            const after = tenants.settings(id)!
            if (before && before.sarvam !== after.sarvam) activity.log(me, after.sarvam ? 'better voice on' : 'better voice off', id)
            if (before && before.ai !== after.ai) activity.log(me, after.ai ? 'AI understanding on' : 'AI understanding off', id)
          }
          send(errors.length ? 400 : 200, errors.length ? { errors } : { ok: true })
        })
      } else {
        if (action === 'disconnect') tenants.disconnect(id)
        else tenants.disable(id)
        activity.log(me, action === 'disconnect' ? 'disconnected' : 'disabled', id)
        send(200, { ok: true })
      }
    } else if (path === '/api/admin/status' && method === 'GET') send(200, status())
    else if (path === '/api/admin/activity' && method === 'GET') send(200, { activity: activity.recent() })
    else if (path === '/api/admin/admins' && method === 'GET') {
      send(200, { admins: (db.prepare('SELECT email FROM admins ORDER BY id').all() as { email: string }[]).map((a) => a.email), me })
    } else if (path === '/api/admin/admins' && method === 'POST') {
      body(async ({ email, password }) => {
        if (!validEmail(email) || !goodPassword(password)) return send(400, { error: 'badAdmin' })
        const clean = email.trim().toLowerCase()
        if (db.prepare('SELECT 1 FROM admins WHERE email = ?').get(clean)) return send(400, { error: 'badAdmin' })
        const salt = randomBytes(16)
        db.prepare('INSERT INTO admins (email, salt, hash) VALUES (?, ?, ?)').run(clean, salt, await derive(password, salt))
        activity.log(me, 'admin added')
        send(200, { ok: true })
      })
    } else if (path === '/api/admin/admins/remove' && method === 'POST') {
      body(({ email }) => {
        const clean = typeof email === 'string' ? email.trim().toLowerCase() : ''
        const count = (db.prepare('SELECT COUNT(*) AS n FROM admins').get() as { n: number }).n
        // Never yourself, and never the last one: nobody could sign in afterwards.
        if (clean === me || count <= 1) return send(400, { error: 'cannotRemove' })
        if (!db.prepare('DELETE FROM admins WHERE email = ?').run(clean).changes) return send(404, { error: 'No such admin' })
        endSessions(clean)
        activity.log(me, 'admin removed')
        send(200, { ok: true })
      })
    } else if (path === '/api/admin/password' && method === 'POST') {
      body(async ({ current, next }) => {
        if (!goodPassword(next)) return send(400, { error: 'badAdmin' })
        let failed = failures.get(me)
        if (failed && failed.until < now()) failed = undefined
        if (failed && failed.count >= TRIES) return send(429, { error: 'tooManyTries' })
        const row = db.prepare('SELECT * FROM admins WHERE email = ?').get(me) as { salt: Uint8Array; hash: Uint8Array }
        if (typeof current !== 'string' || current.length > 200 || !timingSafeEqual(await derive(current, row.salt), row.hash)) {
          failures.set(me, { count: (failed?.count ?? 0) + 1, until: now() + LOCK_MS })
          return send(403, { error: 'passwordWrong' })
        }
        failures.delete(me)
        const salt = randomBytes(16)
        db.prepare('UPDATE admins SET salt = ?, hash = ? WHERE email = ?').run(salt, await derive(next, salt), me)
        endSessions(me)
        activity.log(me, 'password changed')
        send(200, { ok: true }, cookie('', 0))
      })
    } else send(404, { error: 'Not found' })
    return true
  }
  const hasAdmin = () => Boolean(db.prepare('SELECT 1 FROM admins').get())
  return Object.assign(handler, { seed, hasAdmin })
}
