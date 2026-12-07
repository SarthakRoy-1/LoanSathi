// What admins did, newest first. Only the kind of action and the bank number are kept: never a code, key, token, password or pack.
import type { DatabaseSync } from 'node:sqlite'

export type Action = 'bank added' | 'new code' | 'disconnected' | 'disabled' | 'pack saved' | 'settings changed'
  | 'admin added' | 'admin removed' | 'password changed' | 'sign-in failed'
  | 'better voice on' | 'better voice off' | 'AI understanding on' | 'AI understanding off'
const KEEP = 1000

export function openActivity(db: DatabaseSync, now: () => number = Date.now) {
  db.exec('CREATE TABLE IF NOT EXISTS activity (id INTEGER PRIMARY KEY, at INTEGER NOT NULL, admin TEXT NOT NULL, action TEXT NOT NULL, bank INTEGER)')
  return {
    /** For a failed sign-in `admin` is the email that was tried, as typed. */
    log(admin: string, action: Action, bank?: number) {
      const { lastInsertRowid } = db.prepare('INSERT INTO activity (at, admin, action, bank) VALUES (?, ?, ?, ?)').run(now(), admin.slice(0, 254), action, bank ?? null)
      // Made-up sign-in names must not fill the disk.
      db.prepare('DELETE FROM activity WHERE id <= ?').run(Number(lastInsertRowid) - KEEP)
    },
    recent: () => db.prepare('SELECT at, admin, action, bank FROM activity ORDER BY id DESC LIMIT 100').all() as { at: number; admin: string; action: Action; bank: number | null }[],
  }
}
