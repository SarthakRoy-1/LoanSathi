// Every table, in SQLite SQL that Turso and the local file both run. Safe to run on every start.
export const SCHEMA = [
  // When a bank's journey pack was last uploaded by an admin, and last taken from the bank's own site.
  'CREATE TABLE IF NOT EXISTS pack_times (bank_id INTEGER PRIMARY KEY, uploaded INTEGER, updated INTEGER)',
  // The bank's own document, added by an admin, that Sathi answers questions from.
  'CREATE TABLE IF NOT EXISTS bank_facts (bank_id INTEGER PRIMARY KEY, text TEXT NOT NULL, updated INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS bank_settings (bank_id INTEGER PRIMARY KEY, json TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS meta (name TEXT PRIMARY KEY, value TEXT NOT NULL)',
  `CREATE TABLE IF NOT EXISTS banks (id INTEGER PRIMARY KEY, name TEXT NOT NULL, origin TEXT NOT NULL UNIQUE, status TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 0,
    code_hash TEXT, code_expires INTEGER NOT NULL DEFAULT 0, paired INTEGER, pack TEXT)`,
  'CREATE TABLE IF NOT EXISTS admins (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, salt BLOB NOT NULL, hash BLOB NOT NULL)',
  'CREATE TABLE IF NOT EXISTS activity (id INTEGER PRIMARY KEY, at INTEGER NOT NULL, admin TEXT NOT NULL, action TEXT NOT NULL, bank INTEGER)',
  // Shared by every server instance: sign-ins (only a hash of the cookie), lockouts, wrong pairing codes, and keyed calls per bank per UTC day.
  'CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, email TEXT NOT NULL, seen INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS login_failures (key TEXT PRIMARY KEY, count INTEGER NOT NULL, until INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS pair_log (at INTEGER NOT NULL, who TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS daily_use (bank_id INTEGER NOT NULL, day TEXT NOT NULL, count INTEGER NOT NULL, PRIMARY KEY (bank_id, day))',
]
