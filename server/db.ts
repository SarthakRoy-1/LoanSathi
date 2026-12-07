// One small async database. With TURSO_DATABASE_URL set it is Turso (libSQL over HTTP, pure JS, fine on Vercel);
// otherwise a local file through node:sqlite. Both are loaded only when used, and both run the same SQLite SQL.
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { SCHEMA } from './schema.ts'

export type Arg = string | number | null | Uint8Array
export type Statement = string | [sql: string, args: Arg[]]
export interface Db {
  all<T = Record<string, unknown>>(sql: string, args?: Arg[]): Promise<T[]>
  get<T = Record<string, unknown>>(sql: string, args?: Arg[]): Promise<T | undefined>
  /** `changes` is the rows touched, `id` the last inserted row id. */
  run(sql: string, args?: Arg[]): Promise<{ changes: number; id: number }>
  /** All of the statements or none. */
  batch(statements: Statement[]): Promise<void>
}
interface Result { rows: Record<string, unknown>[]; changes: number; id: number }
interface Backend { execute(sql: string, args: Arg[]): Promise<Result>; batch(statements: [string, Arg[]][]): Promise<void> }

const pair = (s: Statement): [string, Arg[]] => (typeof s === 'string' ? [s, []] : s)

function wrap(backend: Backend): Db {
  return {
    all: async <T>(sql: string, args: Arg[] = []) => (await backend.execute(sql, args)).rows as T[],
    get: async <T>(sql: string, args: Arg[] = []) => (await backend.execute(sql, args)).rows[0] as T | undefined,
    run: async (sql, args = []) => {
      const { changes, id } = await backend.execute(sql, args)
      return { changes, id }
    },
    batch: (statements) => backend.batch(statements.map(pair)),
  }
}

async function fileBackend(path: string): Promise<Backend> {
  const { DatabaseSync } = await import('node:sqlite')
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  const execute = (sql: string, args: Arg[]): Result => {
    const statement = db.prepare(sql)
    // A statement with columns (SELECT, or RETURNING) gives rows; any other gives a count.
    if (statement.columns().length) return { rows: statement.all(...args).map((row) => ({ ...row })), changes: 0, id: 0 }
    const { changes, lastInsertRowid } = statement.run(...args)
    return { rows: [], changes: Number(changes), id: Number(lastInsertRowid) }
  }
  return {
    execute: async (sql, args) => execute(sql, args),
    batch: async (statements) => {
      db.exec('BEGIN')
      try {
        for (const [sql, args] of statements) execute(sql, args)
        db.exec('COMMIT')
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    },
  }
}

async function tursoBackend(url: string, authToken: string | undefined): Promise<Backend> {
  const { createClient } = await import('@libsql/client/web')
  const client = createClient({ url, authToken })
  return {
    execute: async (sql, args) => {
      const result = await client.execute({ sql, args })
      // Blobs arrive as ArrayBuffer; the rest of the server expects bytes like the file backend gives.
      const rows = result.rows.map((row) => Object.fromEntries(result.columns.map((name, i) => [name, row[i] instanceof ArrayBuffer ? new Uint8Array(row[i] as ArrayBuffer) : row[i]])))
      return { rows, changes: result.rowsAffected, id: Number(result.lastInsertRowid ?? 0) }
    },
    batch: async (statements) => void (await client.batch(statements.map(([sql, args]) => ({ sql, args })), 'write')),
  }
}

/** Opens the database named by the environment (Turso, else the file at DB_PATH) and makes sure every table exists. */
export async function openDb(env: Record<string, string | undefined> = process.env): Promise<Db> {
  const url = env.TURSO_DATABASE_URL?.trim()
  const backend = url
    ? await tursoBackend(url, env.TURSO_AUTH_TOKEN?.trim() || undefined)
    : await fileBackend(env.DB_PATH ?? fileURLToPath(new URL('../data/sathi.db', import.meta.url)))
  const db = wrap(backend)
  await db.batch(SCHEMA)
  return db
}
