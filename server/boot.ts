// Puts the database, the banks' routes and the admin routes together. The local server and the Vercel function both start here.
import { adminApi } from './admin.ts'
import type { Api } from './app.ts'
import { dailyCap, keyStatus } from './config.ts'
import { openDb } from './db.ts'
import { keysFrom, openKeyed } from './keyed.ts'
import { sathiApi } from './sathiApi.ts'
import { openTenants } from './tenants.ts'

/** Opens the database, makes the first admin if there is none (safe on every start), and returns the api. `notice` gets plain messages for the owner. */
export async function boot(env: Record<string, string | undefined>, address: string, notice: (message: string) => void = () => {}): Promise<Api> {
  const db = await openDb(env)
  const tenants = openTenants(db)
  const admin = adminApi(db, tenants, Date.now, () => keyStatus(env, address))
  if (await admin.seed(env.ADMIN_EMAIL, env.ADMIN_PASSWORD)) notice('First admin created from the environment.')
  else if (!(await admin.hasAdmin())) notice('No admin yet: set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters) and restart.')
  const sathi = sathiApi(tenants, openKeyed(keysFrom(env)), dailyCap(env.SATHI_DAILY_CAP))
  // The banks' routes first, then the admin site's.
  return (req, res, headers) => sathi(req, res, headers) || admin(req, res, headers)
}
