import { existsSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { adminApi } from './admin.ts'
import { createApp } from './app.ts'
import { dailyCap, keyStatus, publicUrl } from './config.ts'
import { keysFrom, openKeyed } from './keyed.ts'
import { sathiApi } from './sathiApi.ts'
import { openTenants } from './tenants.ts'

const root = fileURLToPath(new URL('../dist', import.meta.url))
const port = Number(process.env.PORT ?? 3000)
// Local runs stay private; Docker sets HOST=0.0.0.0 so the mapped port works.
const host = process.env.HOST ?? '127.0.0.1'
// Where bank pages find Sathi. Behind a proxy, set this to the public https address; the proxy ends TLS and HOST stays 0.0.0.0.
let address: string
try {
  address = publicUrl(process.env.SATHI_PUBLIC_URL, port)
} catch (error) {
  console.error((error as Error).message)
  process.exit(1)
}

if (!existsSync(root)) {
  console.error('dist/ is missing. Run "npm run build" first.')
  process.exit(1)
}

const dbPath = process.env.DB_PATH ?? fileURLToPath(new URL('../data/sathi.db', import.meta.url))
mkdirSync(dirname(dbPath), { recursive: true })
const db = new DatabaseSync(dbPath)
const tenants = openTenants(db)
const admin = adminApi(db, tenants, Date.now, () => keyStatus(process.env, address))
if (await admin.seed(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD)) console.log('First admin created from .env.')
else if (!admin.hasAdmin()) console.warn('No admin yet: set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters) in .env and restart.')

const sathi = sathiApi(tenants, openKeyed(keysFrom(process.env)), dailyCap(process.env.SATHI_DAILY_CAP))
// The banks' routes first, then the admin site's.
createApp(root, (req, res, headers) => sathi(req, res, headers) || admin(req, res, headers)).listen(port, host, () => console.log(`Sathi is running at http://localhost:${port}; bank pages load ${address}/sathi.js`))
