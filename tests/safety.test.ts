import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { LANGS } from '../web/src/journey.ts'
import type { Pack } from '../web/src/journey.ts'
import { parseReply } from '../web/src/sathi/confirm.ts'
import { guard } from '../web/src/sathi/guard.ts'
import { parseAmount, toWords } from '../web/src/sathi/numbers.ts'

const pack: Pack = JSON.parse(readFileSync(new URL('../web/public/journey.json', import.meta.url), 'utf8'))
const screen = (id: string) => structuredClone(pack.screens.find((s) => s.id === id)!)

describe('guard', () => {
  const protectedFields = pack.screens.flatMap((s) => s.fields.filter((f) => f.protected).map((f) => [s.id, f.id]))

  it.each(protectedFields)('never acts on %s/%s, even if the pack is tampered with', (screenId, fieldId) => {
    const tampered = screen(screenId)
    const field = tampered.fields.find((f) => f.id === fieldId)!
    field.protected = false
    field.actions = ['fill', 'select', 'next', 'scroll', 'open_upload']
    for (const action of field.actions)
      expect(guard(tampered, { fieldId, action, value: '123456' }, 'do').kind).toBe('highlight')
  })

  const fill = { fieldId: 'loan_amount', action: 'select', value: '20000' }

  it('asks for confirmation only in do mode with an allowed, valid action', () => {
    expect(guard(screen('loan'), fill, 'do')).toMatchObject({ kind: 'confirm', value: '20000' })
    expect(guard(screen('loan'), fill, 'guide').kind).toBe('highlight')
    expect(guard(screen('loan'), fill, null).kind).toBe('highlight')
    expect(guard(screen('loan'), { ...fill, value: '999999' }, 'do').kind).toBe('highlight')
    expect(guard(screen('loan'), { ...fill, action: 'next' }, 'do').kind).toBe('highlight')
    expect(guard(screen('loan'), { ...fill, value: 20000 }, 'do').kind).toBe('highlight')
  })

  it('ignores fields from other screens and malformed input', () => {
    expect(guard(screen('welcome'), fill, 'do').kind).toBe('say')
    for (const bad of [null, undefined, 'otp', 5, [], {}]) expect(guard(screen('loan'), bad, 'do').kind).toBe('say')
  })
})

describe('parseReply', () => {
  it.each(['yes', 'Yes.', 'yes please', 'हाँ', 'हां जी', 'जी हाँ।', 'haan ji', 'হ্যাঁ', 'হ্যা', 'জি হ্যাঁ'])('yes: %s', (text) => {
    expect(parseReply(text)).toBe('yes')
  })

  it.each(['no', "no don't", 'yes no', 'not yet', 'नहीं', 'हाँ मत करो', 'ना', 'না', 'হ্যাঁ না'])('no: %s', (text) => {
    expect(parseReply(text)).toBe('no')
  })

  it.each(['', '   ', 'ok', 'hmm', 'what', 'yesterday', 'yes but change it', 'maybe yes', 'हाँ लेकिन रकम बदलो', 'কী'])(
    'unclear: "%s"',
    (text) => {
      expect(parseReply(text)).toBe('unclear')
    },
  )
})

describe('numbers', () => {
  it.each([
    ['20000', 20000],
    ['₹20,000', 20000],
    ['1,25,000 रुपये', 125000],
    ['২০,০০০ টাকা', 20000],
    ['१५००० रुपए', 15000],
    ['twenty thousand rupees', 20000],
    ['my income is fifteen thousand', 15000],
    ['twenty five thousand', 25000],
    ['one lakh twenty-five thousand', 125000],
    ['two hundred and fifty', 250],
    ['बीस हज़ार', 20000],
    ['बीस हजार रुपये चाहिए', 20000],
    ['पंद्रह हज़ार', 15000],
    ['15 हज़ार', 15000],
    ['डेढ़ लाख', 150000],
    ['साढ़े बारह हज़ार', 12500],
    ['বিশ হাজার', 20000],
    ['কুড়ি হাজার টাকা', 20000],
    ['পনেরো হাজার', 15000],
    ['এক লাখ পঁচিশ হাজার', 125000],
  ])('hears %s', (text, amount) => {
    expect(parseAmount(text)).toBe(amount)
  })

  it.each(['', 'hello', 'सवा लाख', '1.5 lakh', 'ten or twenty thousand', 'five six'])('refuses to guess: "%s"', (text) => {
    expect(parseAmount(text)).toBeNull()
  })

  it('reads amounts the Indian way', () => {
    expect(toWords(125000, 'en')).toBe('one lakh twenty-five thousand')
    expect(toWords(125000, 'hi')).toBe('एक लाख पच्चीस हज़ार')
    expect(toWords(125000, 'bn')).toBe('এক লাখ পঁচিশ হাজার')
    expect(() => toWords(1.5, 'en')).toThrow(RangeError)
  })

  it.each(LANGS)('hears back every amount it reads in %s', (lang) => {
    const samples = [...Array(100).keys(), 100, 101, 250, 999, 1000, 1891, 15000, 19528, 22692, 100000, 125000, 1000000]
    for (const n of samples) expect([n, parseAmount(toWords(n, lang))]).toEqual([n, n])
  })
})
