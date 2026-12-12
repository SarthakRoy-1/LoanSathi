// Puts the database, the banks' routes and the admin routes together. The local server and the Vercel function both start here.
import { adminApi } from './admin.ts'
import type { Api } from './app.ts'
import { bankPerMinute, dailyCap, keyStatus } from './config.ts'
import { openDb } from './db.ts'
import { keysFrom, openKeyed } from './keyed.ts'
import { rateLimited } from './limits.ts'
import { sathiApi } from './sathiApi.ts'
import { openTenants } from './tenants.ts'

/** Opens the database, makes the first admin if there is none (safe on every start), and returns the api. `notice` gets plain messages for the owner. */
export async function boot(env: Record<string, string | undefined>, address: string, notice: (message: string) => void = () => {}): Promise<Api> {
  const db = await openDb(env)
  const tenants = openTenants(db, Date.now, fetch)
  const admin = adminApi(db, tenants, Date.now, () => keyStatus(env, address))
  if (await admin.seed(env.ADMIN_EMAIL, env.ADMIN_PASSWORD)) notice('First admin created from the environment.')
  else if (!(await admin.hasAdmin())) notice('No admin yet: set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters) and restart.')
  // Test-only, off by default: a local stand-in for Sarvam and OpenRouter, so a load test never reaches (or pays) the real ones.
  const fake = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(env.SATHI_FAKE_UPSTREAM ?? '') ? env.SATHI_FAKE_UPSTREAM : undefined
  const upstream: typeof fetch = (url, init) => fetch(String(url).replace(/^https:\/\/[^/]+/, fake!), init)
  const sathi = sathiApi(tenants, openKeyed(keysFrom(env), fake ? upstream : fetch), dailyCap(env.SATHI_DAILY_CAP), Date.now, undefined, bankPerMinute(env.SATHI_BANK_PER_MIN))
  // The banks' routes first, then the admin site's.
  return rateLimited((req, res, headers) => sathi(req, res, headers) || admin(req, res, headers))
}
