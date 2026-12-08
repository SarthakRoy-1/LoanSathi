// The banks Sathi serves. A bank is paired once with a one-time code; after that its own server holds a key,
// uses it to ask for short-lived tokens, and its pages use the token. Only a hash of the code is kept, and keys
// are worked out from a master secret and a counter, so no key is stored.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { LANGS, validatePack } from '../web/src/journey.ts'
import type { Lang, Pack, Settings } from '../web/src/journey.ts'
import type { Db } from './db.ts'

const CODE_MS = 10 * 60_000
const TOKEN_MS = 15 * 60_000
const STAMP_MS = 5 * 60_000
const TRIES = 10
/** Wrong codes the whole service takes in a minute from everyone: a ceiling, so one address cannot stop the others from pairing but a flood still ends. */
const TRIES_ALL = 300
const TRY_WINDOW_MS = 60_000
const MAX_PACK = 500_000

export type TenantError = 'badName' | 'badOrigin' | 'badCode' | 'tooManyTries' | 'badSignature'
const DEFAULTS: Settings = { voice: true, lang: 'en', helpline: '', name: '', buttonSide: 'right', buttonOffset: 0, buttonDrag: false, voiceChoice: false, sarvam: false, ai: false }
// \p{M}: the vowel signs of Hindi, Kannada, Tamil ... are marks, not letters.
const PLAIN = /^[\p{L}\p{M}\p{N} +\-().,/]*$/u

export type Status = 'waiting' | 'connected' | 'disabled'
interface Row { id: number; name: string; origin: string; status: Status; version: number; code_hash: string | null; code_expires: number; paired: number | null }

const sha = (text: string) => createHash('sha256').update(text).digest('hex')
const mac = (key: string | Buffer, text: string) => createHmac('sha256', key).update(text).digest('hex')
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))
/** What a bank's server sends with its request, so Sathi can check it. */
export const sign = (key: string, text: string) => mac(key, text)

/** Only a bare web address (a trailing slash is dropped): https, or plain http on this machine for demos. */
export function cleanOrigin(value: unknown): string | null {
  if (typeof value !== 'string') return null
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return null
  }
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1'
  if (!(url.protocol === 'https:' || (url.protocol === 'http:' && local))) return null
  return url.origin === value.replace(/\/$/, '') ? url.origin : null
}

export function openTenants(db: Db, now: () => number = Date.now) {
  // The master secret is made on first use and stays in the database, so every server instance shares it.
  let masterOnce: Promise<string> | undefined
  const master = () => (masterOnce ??= (async () => {
    await db.run("INSERT OR IGNORE INTO meta (name, value) VALUES ('master', ?)", [randomBytes(32).toString('base64url')])
    return (await db.get<{ value: string }>("SELECT value FROM meta WHERE name = 'master'"))!.value
  })().catch((error) => { masterOnce = undefined; throw error }))

  const row = (id: number) => db.get<Row>('SELECT * FROM banks WHERE id = ?', [id])
  const keyFor = async (bank: Row) => mac(await master(), `key:${bank.id}:${bank.version}`)
  const tokenPart = (bank: Row, expires: number) => `${bank.id}.${bank.version}.${expires}`
  async function settingsOf(id: number): Promise<Settings | null> {
    if (!(await row(id))) return null
    const stored = await db.get<{ json: string }>('SELECT json FROM bank_settings WHERE bank_id = ?', [id])
    return { ...DEFAULTS, ...(stored ? JSON.parse(stored.json) : {}) }
  }

  return {
    async add(name: unknown, origin: unknown): Promise<{ id: number } | { error: TenantError }> {
      if (typeof name !== 'string' || !name.trim() || name.length > 80) return { error: 'badName' }
      const clean = cleanOrigin(origin)
      if (!clean) return { error: 'badOrigin' }
      // The UNIQUE address makes this safe when two requests race.
      const added = await db.run("INSERT OR IGNORE INTO banks (name, origin, status) VALUES (?, ?, 'waiting')", [name.trim(), clean])
      return added.changes ? { id: added.id } : { error: 'badOrigin' }
    },

    list: () => db.all<Pick<Row, 'id' | 'name' | 'origin' | 'status' | 'paired'>>('SELECT id, name, origin, status, paired FROM banks ORDER BY id'),

    /** A new one-time code, shown once to the admin. An earlier code stops working; a disabled bank may pair again. */
    async newCode(id: number): Promise<string | null> {
      if (!(await row(id))) return null
      const code = randomBytes(24).toString('base64url')
      await db.run("UPDATE banks SET code_hash = ?, code_expires = ?, status = CASE status WHEN 'disabled' THEN 'waiting' ELSE status END WHERE id = ?", [sha(code), now() + CODE_MS, id])
      return code
    },

    /** Spends the code, from the bank's own web address, and hands over the bank's key. */
    async pair(code: unknown, origin: unknown, who = ''): Promise<{ siteId: number; key: string } | { error: TenantError }> {
      const since = now() - TRY_WINDOW_MS
      // Wrong guesses are counted in the database, so every server instance sees them: per address, and a high ceiling for everyone.
      const tried = await db.get<{ mine: number; total: number }>('SELECT COALESCE(SUM(who = ?), 0) AS mine, COUNT(*) AS total FROM pair_log WHERE at > ?', [who, since])
      if (tried!.mine >= TRIES || tried!.total >= TRIES_ALL) return { error: 'tooManyTries' }
      const refuse = async (): Promise<{ error: TenantError }> => {
        await db.batch([['DELETE FROM pair_log WHERE at <= ?', [since]], ['INSERT INTO pair_log (at, who) VALUES (?, ?)', [now(), who]]])
        return { error: 'badCode' }
      }
      const bank = typeof code === 'string' && code.length < 200
        ? await db.get<Row>('SELECT * FROM banks WHERE code_hash = ? AND code_expires > ?', [sha(code), now()])
        : undefined
      if (!bank || bank.origin !== cleanOrigin(origin) || bank.status === 'disabled') return refuse()
      // A new key each time, so an earlier one stops working. One statement spends the code: of two requests at once, only one changes a row.
      const spent = await db.run("UPDATE banks SET code_hash = NULL, code_expires = 0, status = 'connected', version = version + 1, paired = ? WHERE id = ? AND code_hash = ?", [now(), bank.id, bank.code_hash])
      if (!spent.changes) return refuse()
      return { siteId: bank.id, key: await keyFor((await row(bank.id))!) }
    },

    /** The bank's server asks for a page token. `signature` covers the stamp and the body. */
    async token(siteId: unknown, stamp: unknown, body: unknown, signature: unknown): Promise<{ token: string; expires: number } | { error: TenantError }> {
      const bank = typeof siteId === 'number' ? await row(siteId) : undefined
      const at = Number(stamp)
      const fine = bank?.status === 'connected' && typeof body === 'string' && typeof signature === 'string'
        && Number.isFinite(at) && Math.abs(now() - at) <= STAMP_MS && same(mac(await keyFor(bank), `${stamp}.${body}`), signature)
      if (!bank || !fine) return { error: 'badSignature' }
      const expires = now() + TOKEN_MS
      return { token: `${tokenPart(bank, expires)}.${mac(await master(), `token:${tokenPart(bank, expires)}`)}`, expires }
    },

    /** A page token, sent from the registered web address, or null. */
    async check(token: unknown, origin: unknown): Promise<{ siteId: number } | null> {
      const [id, version, expires, signature] = typeof token === 'string' ? token.split('.') : []
      // Turso refuses a non-number in a query (the local file database let it through), so refuse a malformed token first.
      if (!Number.isSafeInteger(Number(id)) || !Number.isSafeInteger(Number(version))) return null
      const bank = await row(Number(id))
      if (!bank || !signature || bank.status !== 'connected' || bank.origin !== origin || bank.version !== Number(version) || Number(expires) < now()) return null
      return same(mac(await master(), `token:${tokenPart(bank, Number(expires))}`), signature) ? { siteId: bank.id } : null
    },

    /** True for the web address of a bank that is connected, so a browser's first question can be answered. */
    knows: async (origin: unknown) => typeof origin === 'string' && Boolean(await db.get("SELECT 1 FROM banks WHERE origin = ? AND status = 'connected'", [origin])),

    /** Keeps the bank's journey pack if it is sound; otherwise says why not and keeps the old one. */
    async setPack(id: number, text: string): Promise<string[]> {
      if (!(await row(id))) return ['no such bank']
      if (text.length > MAX_PACK) return ['pack is too large']
      let pack: Pack
      try {
        pack = JSON.parse(text) as Pack
      } catch {
        return ['pack is not valid JSON']
      }
      let errors: string[]
      try {
        errors = validatePack(pack)
      } catch {
        return ['pack has the wrong shape']
      }
      if (!errors.length) await db.run('UPDATE banks SET pack = ? WHERE id = ?', [JSON.stringify(pack), id])
      return errors
    },

    async pack(id: number): Promise<Pack | null> {
      const stored = await db.get<{ pack: string | null }>('SELECT pack FROM banks WHERE id = ?', [id])
      return stored?.pack ? (JSON.parse(stored.pack) as Pack) : null
    },

    /** Ends the connection: tokens and the key stop working until the bank is paired again. */
    async disconnect(id: number) {
      await db.run("UPDATE banks SET status = 'waiting', version = version + 1, code_hash = NULL WHERE id = ? AND status = 'connected'", [id])
    },

    settings: settingsOf,

    /** Keeps the settings if every field is sound; otherwise says which are not and keeps the old ones. */
    async setSettings(id: number, input: unknown): Promise<string[]> {
      const old = await settingsOf(id)
      if (!old) return ['no such bank']
      const { voice, lang, helpline, name, buttonSide = old.buttonSide, buttonOffset = old.buttonOffset, buttonDrag = old.buttonDrag, voiceChoice = old.voiceChoice, sarvam = old.sarvam, ai = old.ai } = (input ?? {}) as Record<string, unknown>
      const errors: string[] = []
      if (typeof voice !== 'boolean') errors.push('voice must be on or off')
      if (!LANGS.includes(lang as Lang)) errors.push('language must be hi or en')
      if (typeof helpline !== 'string' || helpline.length > 80 || !PLAIN.test(helpline)) errors.push('helpline: up to 80 letters, digits, spaces and + - ( ) . , /')
      if (typeof name !== 'string' || name.length > 30 || !PLAIN.test(name)) errors.push('name: up to 30 letters, digits and spaces')
      if (buttonSide !== 'right' && buttonSide !== 'left') errors.push('button position must be right or left')
      if (typeof buttonOffset !== 'number' || !Number.isInteger(buttonOffset) || buttonOffset < 0 || buttonOffset > 200) errors.push('button offset must be a whole number from 0 to 200')
      if (typeof buttonDrag !== 'boolean') errors.push('dragging must be on or off')
      if (typeof voiceChoice !== 'boolean') errors.push('voice choice must be on or off')
      if (typeof sarvam !== 'boolean' || typeof ai !== 'boolean') errors.push('better voice and AI understanding must be on or off')
      if (!errors.length) {
        const clean: Settings = { voice: voice as boolean, lang: lang as Lang, helpline: (helpline as string).trim(), name: (name as string).trim(), buttonSide: buttonSide as Settings['buttonSide'], buttonOffset: buttonOffset as number, buttonDrag: buttonDrag as boolean, voiceChoice: (voiceChoice as boolean) && (sarvam as boolean), sarvam: sarvam as boolean, ai: ai as boolean }
        await db.run('INSERT INTO bank_settings (bank_id, json) VALUES (?, ?) ON CONFLICT (bank_id) DO UPDATE SET json = excluded.json', [id, JSON.stringify(clean)])
      }
      return errors
    },

    async disable(id: number) {
      await db.run("UPDATE banks SET status = 'disabled', version = version + 1, code_hash = NULL WHERE id = ?", [id])
    },

    /** Counts one keyed call for this bank on this UTC day ("2026-12-07") and says how many it has made, in the database so every instance shares the count. */
    async countUse(id: number, day: string): Promise<number> {
      const [used] = await db.all<{ count: number }>('INSERT INTO daily_use (bank_id, day, count) VALUES (?, ?, 1) ON CONFLICT (bank_id, day) DO UPDATE SET count = count + 1 RETURNING count', [id, day])
      return used.count
    },
  }
}
export type Tenants = ReturnType<typeof openTenants>
