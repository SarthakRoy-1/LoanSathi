// The demo bank's database: one made-up customer, kept in SQLite. No real money or personal data.
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { accountState, applyAction, openAccount } from '../web/src/account.ts'
import type { Account, AccountState, Refusal } from '../web/src/account.ts'
import type { Pack } from '../web/src/journey.ts'

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS accounts (id INTEGER PRIMARY KEY CHECK (id = 1), balance INTEGER NOT NULL CHECK (balance >= 0));
  CREATE TABLE IF NOT EXISTS entries (id INTEGER PRIMARY KEY, label_en TEXT NOT NULL, label_hi TEXT NOT NULL, date_en TEXT NOT NULL, date_hi TEXT NOT NULL, amount INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS paid_bills (bill TEXT PRIMARY KEY);
  CREATE TABLE IF NOT EXISTS deposits (id INTEGER PRIMARY KEY, amount INTEGER NOT NULL, months INTEGER NOT NULL, maturity INTEGER NOT NULL, recurring INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS card_switches (name TEXT PRIMARY KEY);
  CREATE TABLE IF NOT EXISTS requests (topic TEXT PRIMARY KEY);
`

export function openBank(path: string, pack: Pack) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec(SCHEMA)

  const rows = (sql: string) => db.prepare(sql).all() as Record<string, string | number>[]

  /** Writes what changed between two states, all or nothing. */
  function save(before: AccountState, after: AccountState) {
    db.exec('BEGIN')
    try {
      db.prepare('INSERT INTO accounts (id, balance) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET balance = excluded.balance').run(after.balance)
      const addEntry = db.prepare('INSERT INTO entries (label_en, label_hi, date_en, date_hi, amount) VALUES (?, ?, ?, ?, ?)')
      // New entries are at the front of the list; the oldest of them is written first.
      for (const e of after.entries.slice(0, after.entries.length - before.entries.length).reverse())
        addEntry.run(e.label.en, e.label.hi, e.date.en, e.date.hi, e.amount)
      const addDeposit = db.prepare('INSERT INTO deposits (amount, months, maturity, recurring) VALUES (?, ?, ?, ?)')
      for (const d of after.deposits.slice(before.deposits.length)) addDeposit.run(d.amount, d.months, d.maturity, Number(d.recurring))
      for (const bill of after.paidBills) db.prepare('INSERT OR IGNORE INTO paid_bills (bill) VALUES (?)').run(bill)
      for (const topic of after.requests) db.prepare('INSERT OR IGNORE INTO requests (topic) VALUES (?)').run(topic)
      db.exec('DELETE FROM card_switches')
      for (const name of after.cardSwitches) db.prepare('INSERT INTO card_switches (name) VALUES (?)').run(name)
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  function load(): Account {
    return {
      ...openAccount(pack.bank),
      balance: rows('SELECT balance FROM accounts')[0].balance as number,
      entries: rows('SELECT * FROM entries ORDER BY id DESC').map((r) => ({
        label: { en: r.label_en as string, hi: r.label_hi as string },
        date: { en: r.date_en as string, hi: r.date_hi as string },
        amount: r.amount as number,
      })),
      deposits: rows('SELECT * FROM deposits ORDER BY id').map((r) => ({
        amount: r.amount as number, months: r.months as number, maturity: r.maturity as number, recurring: r.recurring === 1,
      })),
      paidBills: new Set(rows('SELECT bill FROM paid_bills').map((r) => r.bill as string)),
      cardSwitches: new Set(rows('SELECT name FROM card_switches').map((r) => r.name as string)),
      requests: rows('SELECT topic FROM requests ORDER BY rowid').map((r) => r.topic as string),
    }
  }

  if (!rows('SELECT 1 FROM accounts').length) {
    const sample = accountState(openAccount(pack.bank))
    save({ ...sample, entries: [], paidBills: [], deposits: [] }, sample)
  }

  return {
    read: () => accountState(load()),
    act(action: unknown): { refusal: Refusal | null; state: AccountState } {
      const account = load()
      const before = structuredClone(accountState(account))
      const refusal = applyAction(account, pack, action)
      if (!refusal) save(before, accountState(account))
      return { refusal, state: accountState(load()) }
    },
    close: () => db.close(),
  }
}
export type BankDb = ReturnType<typeof openBank>
