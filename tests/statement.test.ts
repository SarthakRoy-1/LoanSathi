import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Lang, Pack } from '../web/src/journey.ts'
import { createSession } from '../web/src/sathi/session.ts'
import { captureAll } from '../web/src/sathi/statement.ts'

const pack: Pack = JSON.parse(readFileSync(new URL('../web/public/journey.json', import.meta.url), 'utf8'))
const loan = pack.screens.find((s) => s.id === 'loan')!
const read = (lang: Lang, text: string, expected = 'name') =>
  Object.fromEntries(captureAll(loan, lang, text, expected).map((c) => [c.fieldId, c.value]))

describe('one statement, several details', () => {
  const all = { name: 'Sunita Das', business: 'tailoring shop', loan_amount: '20000', purpose: 'equipment', monthly_income: '15000', tenure: '12' }

  it.each([
    'my name is Sathi and I need 20,000 rupees for a tailoring machine',
    'my name is Sathi I need 20,000 rupees for a tailoring machine',
    'My name is Sathi, and I need twenty thousand rupees for a tailoring machine.',
  ])('%s', (text) => {
    expect(read('en', text)).toEqual({ name: 'Sathi', loan_amount: '20000', purpose: 'equipment' })
  })

  it.each([
    'my name is Sunita Das, I run a tailoring shop, I need twenty thousand rupees for a sewing machine, I earn fifteen thousand a month and I will repay in one year',
    'my name is Sunita Das I run a tailoring shop I need 20000 rupees for a sewing machine I earn 15000 a month and I will repay in 12 months',
  ])('fills all six: %s', (text) => {
    expect(read('en', text)).toEqual(all)
  })

  it('reads Hindi and Bengali statements', () => {
    const short = { loan_amount: '20000', purpose: 'equipment' }
    expect(read('hi', 'मेरा नाम सुनीता है और मुझे सिलाई मशीन के लिए बीस हज़ार रुपये चाहिए')).toEqual({ name: 'सुनीता', ...short })
    expect(read('bn', 'আমার নাম সুনীতা আমার সেলাই মেশিন কেনার জন্য বিশ হাজার টাকা দরকার')).toEqual({ name: 'সুনীতা', ...short })
  })

  it('keeps joined words inside one answer', () => {
    expect(read('en', 'I run a tea and snacks shop', 'business')).toEqual({ business: 'tea and snacks shop' })
    expect(read('en', 'bread and butter shop', 'business')).toEqual({ business: 'bread and butter shop' })
  })

  it('leaves a doubtful number to be asked', () => {
    expect(read('en', 'my name is Sunita, 20000')).toEqual({ name: 'Sunita' })
    expect(read('en', 'I need 10000 rupees, I need 20000 rupees', 'loan_amount')).not.toHaveProperty('loan_amount')
  })

  it('asks only for what is missing, writes nothing, then reads all back', () => {
    const session = createSession(pack)
    const ctx = { screen: loan, lang: 'en' as const, values: {} }
    session.choose('do', ctx)
    const out = session.hear('my name is Sathi and I need 20,000 rupees for a tailoring machine', ctx)
    expect(out).toMatchObject({ highlight: 'business' })
    expect(out.acts).toBeUndefined()
    session.hear('tailoring shop', ctx)
    session.hear('15000', ctx)
    expect(session.hear('one year', ctx).say).toContain('Your name: Sathi.')
    expect(session.hear('yes', ctx).acts).toHaveLength(6)
  })
})
