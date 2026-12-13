// What admins did, newest first. Only the kind of action and the bank number are kept: never a code, key, token, password or pack.
import type { Db } from './db.ts'

export type Action = 'bank added' | 'new code' | 'disconnected' | 'disabled' | 'pack saved' | 'source of truth saved' | 'settings changed'
  | 'admin added' | 'admin removed' | 'password changed' | 'sign-in failed' | 'sign-in refused'
  | 'better voice on' | 'better voice off' | 'AI understanding on' | 'AI understanding off'
const KEEP = 1000

export function openActivity(db: Db, now: () => number = Date.now) {
  return {
    /** For a failed sign-in `admin` is the email that was tried, as typed. */
    log: (admin: string, action: Action, bank?: number) => db.batch([
      ['INSERT INTO activity (at, admin, action, bank) VALUES (?, ?, ?, ?)', [now(), admin.slice(0, 254), action, bank ?? null]],
      // Made-up sign-in names must not fill the disk.
      ['DELETE FROM activity WHERE id <= (SELECT MAX(id) FROM activity) - ?', [KEEP]],
    ]),
    recent: () => db.all<{ at: number; admin: string; action: Action; bank: number | null }>('SELECT at, admin, action, bank FROM activity ORDER BY id DESC LIMIT 100'),
  }
}
