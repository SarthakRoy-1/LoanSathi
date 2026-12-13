// The banks Sathi serves. A bank is paired once with a one-time code; after that its own server holds a key,
// uses it to ask for short-lived tokens, and its pages use the token. Only a hash of the code is kept, and keys
// are worked out from a master secret and a counter, so no key is stored.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { LANGS, validatePack } from '../web/src/journey.ts'
import type { Lang, Pack, Settings } from '../web/src/journey.ts'
import { lru } from './cache.ts'
import type { Db } from './db.ts'

const CODE_MS = 10 * 60_000
const TOKEN_MS = 15 * 60_000
const STAMP_MS = 5 * 60_000
const TRIES = 10
/** Wrong codes the whole service takes in a minute from everyone: a ceiling, so one address cannot stop the others from pairing but a flood still ends. */
const TRIES_ALL = 300
const TRY_WINDOW_MS = 60_000
const MAX_PACK = 500_000
/** Sent with every question to the model, so it is kept to a few pages. */
export const MAX_FACTS = 20_000
/** How long a bank's row, pack and settings are served from memory. An admin change made on another instance applies within this. */
export const KEEP_MS = 45_000
/** Paid calls are reserved from the day's cap this many at a time: about one database write per this many calls. */
export const BLOCK = 10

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

/** How often a bank's own site is asked for its journey pack. */
export const REFRESH_PACK_MS = 5 * 60_000

/** `site` reads a bank's own files; without it (tests) a pack only ever changes by upload. */
export function openTenants(db: Db, now: () => number = Date.now, site?: typeof fetch) {
  const asked = new Map<number, number>()
  // The master secret is made on first use and stays in the database, so every server instance shares it.
  let masterOnce: Promise<string> | undefined
  const master = () => (masterOnce ??= (async () => {
    await db.run("INSERT OR IGNORE INTO meta (name, value) VALUES ('master', ?)", [randomBytes(32).toString('base64url')])
    return (await db.get<{ value: string }>("SELECT value FROM meta WHERE name = 'master'"))!.value
  })().catch((error) => { masterOnce = undefined; throw error }))

  // Reads are kept for KEEP_MS; any write through this object forgets them all at once (writes are rare).
  const memory = lru<{ value: unknown; at: number }>(1000, KEEP_MS, () => 1, now)
  let generation = 0
  const forget = () => (generation++, memory.clear())
  async function kept<T>(key: string, read: () => Promise<T>): Promise<T> {
    const hit = memory.get(key)
    if (hit) return hit.value as T
    const before = generation
    const value = await read()
    // A write that happened while reading wins: what was read may be the old state.
    if (before === generation) memory.set(key, { value, at: now() })
    return value
  }
  const row = (id: number) => kept(`row:${id}`, () => db.get<Row>('SELECT * FROM banks WHERE id = ?', [id]))
  /** The row again from the database, when the kept one is a few seconds old: another instance may just have paired this bank. */
  const reread = (id: number) => {
    if (now() - (memory.get(`row:${id}`)?.at ?? 0) < 5000) return undefined
    memory.drop(`row:${id}`)
    return row(id)
  }
  const reserved = new Map<string, { left: number; full: boolean; wait?: Promise<void> }>()
  const keyFor = async (bank: Row) => mac(await master(), `key:${bank.id}:${bank.version}`)
  const tokenPart = (bank: Row, expires: number) => `${bank.id}.${bank.version}.${expires}`
  async function settingsOf(id: number): Promise<Settings | null> {
    if (!(await row(id))) return null
    return kept(`settings:${id}`, async () => {
      const stored = await db.get<{ json: string }>('SELECT json FROM bank_settings WHERE bank_id = ?', [id])
      return { ...DEFAULTS, ...(stored ? JSON.parse(stored.json) : {}) } as Settings
    })
  }
  /** Adds n to the day's count of keyed calls and says the new count; in the database, so every instance shares it. */
  async function countUse(id: number, day: string, n = 1): Promise<number> {
    const [used] = await db.all<{ count: number }>('INSERT INTO daily_use (bank_id, day, count) VALUES (?, ?, ?) ON CONFLICT (bank_id, day) DO UPDATE SET count = count + excluded.count RETURNING count', [id, day, n])
    return used.count
  }

  return {
    async add(name: unknown, origin: unknown): Promise<{ id: number } | { error: TenantError }> {
      if (typeof name !== 'string' || !name.trim() || name.length > 80) return { error: 'badName' }
      const clean = cleanOrigin(origin)
      if (!clean) return { error: 'badOrigin' }
      // The UNIQUE address makes this safe when two requests race.
      const added = await db.run("INSERT OR IGNORE INTO banks (name, origin, status) VALUES (?, ?, 'waiting')", [name.trim(), clean])
      forget()
      return added.changes ? { id: added.id } : { error: 'badOrigin' }
    },

    // An upload from before these times were kept is still found in the activity log.
    list: () => db.all<Pick<Row, 'id' | 'name' | 'origin' | 'status' | 'paired'> & { uploaded: number | null; updated: number | null }>(`SELECT b.id, b.name, b.origin, b.status, b.paired,
      COALESCE(t.uploaded, (SELECT MAX(at) FROM activity WHERE action = 'pack saved' AND bank = b.id)) AS uploaded, t.updated AS updated
      FROM banks b LEFT JOIN pack_times t ON t.bank_id = b.id ORDER BY b.id`),

    /** A new one-time code, shown once to the admin. An earlier code stops working; a disabled bank may pair again. */
    async newCode(id: number): Promise<string | null> {
      if (!(await row(id))) return null
      const code = randomBytes(24).toString('base64url')
      await db.run("UPDATE banks SET code_hash = ?, code_expires = ?, status = CASE status WHEN 'disabled' THEN 'waiting' ELSE status END WHERE id = ?", [sha(code), now() + CODE_MS, id])
      forget()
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
      forget()
      return { siteId: bank.id, key: await keyFor((await row(bank.id))!) }
    },

    /** The bank's server asks for a page token. `signature` covers the stamp and the body. */
    async token(siteId: unknown, stamp: unknown, body: unknown, signature: unknown): Promise<{ token: string; expires: number } | { error: TenantError }> {
      let bank = typeof siteId === 'number' ? await row(siteId) : undefined
      const at = Number(stamp)
      const fine = async () => bank?.status === 'connected' && typeof body === 'string' && typeof signature === 'string'
        && Number.isFinite(at) && Math.abs(now() - at) <= STAMP_MS && same(mac(await keyFor(bank), `${stamp}.${body}`), signature)
      let good = await fine()
      if (!good && typeof siteId === 'number') {
        const again = await reread(siteId)
        if (again) (bank = again), (good = await fine())
      }
      if (!bank || !good) return { error: 'badSignature' }
      const expires = now() + TOKEN_MS
      return { token: `${tokenPart(bank, expires)}.${mac(await master(), `token:${tokenPart(bank, expires)}`)}`, expires }
    },

    /** A page token, sent from the registered web address, or null. */
    async check(token: unknown, origin: unknown): Promise<{ siteId: number } | null> {
      const [id, version, expires, signature] = typeof token === 'string' ? token.split('.') : []
      // Turso refuses a non-number in a query (the local file database let it through), so refuse a malformed token first.
      if (!Number.isSafeInteger(Number(id)) || !Number.isSafeInteger(Number(version))) return null
      let bank = await row(Number(id))
      // A token newer than the kept row (the bank was paired again on another instance) is checked against a fresh one.
      if (bank && signature && bank.version < Number(version)) bank = (await reread(Number(id))) ?? bank
      if (!bank || !signature || bank.status !== 'connected' || bank.origin !== origin || bank.version !== Number(version) || Number(expires) < now()) return null
      return same(mac(await master(), `token:${tokenPart(bank, Number(expires))}`), signature) ? { siteId: bank.id } : null
    },

    /** True for the web address of a bank that is connected, so a browser's first question can be answered. */
    knows: async (origin: unknown) => typeof origin === 'string' && kept(`knows:${origin.slice(0, 200)}`, async () => Boolean(await db.get("SELECT 1 FROM banks WHERE origin = ? AND status = 'connected'", [origin]))),

    /** Keeps the bank's journey pack if it is sound; otherwise says why not and keeps the old one. */
    async setPack(id: number, text: string, from: 'uploaded' | 'updated' = 'uploaded'): Promise<string[]> {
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
      if (!errors.length) {
        // `from` is one of two fixed words, never anything a caller typed.
        await db.batch([['UPDATE banks SET pack = ? WHERE id = ?', [JSON.stringify(pack), id]],
          [`INSERT INTO pack_times (bank_id, ${from}) VALUES (?, ?) ON CONFLICT (bank_id) DO UPDATE SET ${from} = excluded.${from}`, [id, now()]]])
        forget()
      }
      return errors
    },

    /**
     * Takes the bank's current pack from its own registered address (/journey.json), so a change to the bank needs no upload.
     * The same checks apply as to an upload; anything wrong, or out of reach, keeps the pack already held.
     */
    async refreshPack(id: number): Promise<void> {
      if (!site || now() - (asked.get(id) ?? -Infinity) < REFRESH_PACK_MS) return
      asked.set(id, now())
      try {
        const bank = await row(id)
        if (!bank) return
        const answer = await site(`${bank.origin}/journey.json`, { redirect: 'error', signal: AbortSignal.timeout(4000) })
        if (!answer.ok || Number(answer.headers.get('content-length') ?? 0) > MAX_PACK) return
        const fresh = await answer.text()
        const held = await db.get<{ pack: string | null }>('SELECT pack FROM banks WHERE id = ?', [id])
        const parsed = JSON.parse(fresh) as Pack
        // A file with no site section cannot replace one that has it: Sathi would be left with nothing to work from.
        if (!parsed.site || JSON.stringify(parsed) === held?.pack) return
        const errors = await this.setPack(id, fresh, 'updated')
        if (errors.length) console.warn(`Bank ${id}: its journey.json was not taken (${errors.slice(0, 3).join('; ')})`)
      } catch {
        console.warn(`Bank ${id}: its journey.json could not be read`)
      }
    },

    /** The bank's own document that questions are answered from, and when an admin last saved it. */
    facts: (id: number): Promise<{ text: string; updated: number | null }> => kept(`facts:${id}`, async () =>
      (await db.get<{ text: string; updated: number }>('SELECT text, updated FROM bank_facts WHERE bank_id = ?', [id])) ?? { text: '', updated: null }),

    async setFacts(id: number, text: string): Promise<string[]> {
      if (!(await row(id))) return ['no such bank']
      if (text.length > MAX_FACTS) return [`keep it under ${MAX_FACTS} letters`]
      await db.run('INSERT INTO bank_facts (bank_id, text, updated) VALUES (?, ?, ?) ON CONFLICT (bank_id) DO UPDATE SET text = excluded.text, updated = excluded.updated', [id, text.trim(), now()])
      forget()
      return []
    },

    pack: (id: number): Promise<Pack | null> => kept(`pack:${id}`, async () => {
      const stored = await db.get<{ pack: string | null }>('SELECT pack FROM banks WHERE id = ?', [id])
      return stored?.pack ? (JSON.parse(stored.pack) as Pack) : null
    }),

    /** Ends the connection: tokens and the key stop working until the bank is paired again. */
    async disconnect(id: number) {
      await db.run("UPDATE banks SET status = 'waiting', version = version + 1, code_hash = NULL WHERE id = ? AND status = 'connected'", [id])
      forget()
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
        forget()
      }
      return errors
    },

    async disable(id: number) {
      await db.run("UPDATE banks SET status = 'disabled', version = version + 1, code_hash = NULL WHERE id = ?", [id])
      forget()
    },

    countUse,

    /**
     * True when this bank may make one more paid call today (UTC). Calls are reserved from the database in blocks, and only the part of a
     * block that fits under the cap is ever used, so the cap cannot be exceeded. A block left over when an instance stops is lost for that day.
     */
    async underCap(id: number, day: string, cap: number): Promise<boolean> {
      const key = `${id}|${day}`
      const slot = reserved.get(key) ?? { left: 0, full: cap <= 0 }
      reserved.set(key, slot)
      while (!slot.left && !slot.full) {
        slot.wait ??= (async () => {
          const used = await countUse(id, day, BLOCK)
          slot.left += Math.max(0, Math.min(BLOCK, cap - (used - BLOCK)))
          slot.full = used >= cap
        })().finally(() => (slot.wait = undefined))
        await slot.wait
      }
      if (!slot.left) return false
      slot.left--
      return true
    },
  }
}
export type Tenants = ReturnType<typeof openTenants>
