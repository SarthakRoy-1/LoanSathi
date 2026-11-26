import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { fieldError, findOffer, validatePack } from '../web/src/journey.ts'
import type { Pack } from '../web/src/journey.ts'

const load = (): Pack => JSON.parse(readFileSync(new URL('../web/public/journey.json', import.meta.url), 'utf8'))
const pack = load()
const field = (id: string) => pack.screens.flatMap((s) => s.fields).find((f) => f.id === id)!

describe('journey pack', () => {
  it('is valid and has the six screens in order', () => {
    expect(validatePack(pack)).toEqual([])
    expect(pack.screens.map((s) => s.id)).toEqual(['welcome', 'loan', 'ekyc', 'statement', 'mandate', 'kfs'])
  })

  it.each(['aadhaar', 'otp', 'mandate_consent', 'mandate_approve', 'kfs_consent', 'esign'])('protects %s', (id) => {
    expect(field(id)).toMatchObject({ protected: true, actions: [] })
  })

  it('rejects an action on a protected field, a missing translation and a missing offer', () => {
    const bad = load()
    bad.screens[2].fields[1].actions = ['fill']
    bad.screens[0].title.bn = ''
    bad.offers.pop()
    expect(validatePack(bad).join('\n')).toMatch(/protected/)
    expect(validatePack(bad).join('\n')).toMatch(/missing bn/)
    expect(validatePack(bad).join('\n')).toMatch(/no offer/)
  })

  // The app never calculates these; this checks the authored figures are consistent.
  it.each(pack.offers)('has consistent figures for $amount over $tenureMonths months', ({ amount, tenureMonths: n, kfs }) => {
    const r = kfs.interestRate / 1200
    expect(kfs.emi).toBe(Math.round((amount * r * (1 + r) ** n) / ((1 + r) ** n - 1)))
    expect(kfs.totalPayable).toBe(kfs.emi * n)
    expect(kfs.amountReceived).toBe(amount - kfs.processingFee - kfs.gst)
  })

  it('finds only listed offers', () => {
    expect(findOffer(pack, '20000', '12')?.kfs.emi).toBe(1891)
    expect(findOffer(pack, '25000', '12')).toBeUndefined()
  })
})

describe('fieldError', () => {
  it.each([
    ['otp', '123456', null],
    ['otp', '12345', 'invalid'],
    ['otp', '', 'required'],
    ['monthly_income', '15000', null],
    ['monthly_income', '999', 'invalid'],
    ['monthly_income', 'abc', 'invalid'],
    ['loan_amount', '20000', null],
    ['loan_amount', '999999', 'invalid'],
    ['name', '   ', 'required'],
    ['kfs_consent', '', 'required'],
    ['kfs_consent', 'yes', null],
    ['statement_file', '', 'required'],
  ])('%s = "%s" gives %s', (id, value, expected) => {
    expect(fieldError(field(id), value)).toBe(expected)
  })
})
