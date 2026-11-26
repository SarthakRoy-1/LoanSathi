import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Lang, Pack } from '../web/src/journey.ts'
import { createSession } from '../web/src/sathi/session.ts'
import type { Out } from '../web/src/sathi/session.ts'

const pack: Pack = JSON.parse(readFileSync(new URL('../web/public/journey.json', import.meta.url), 'utf8'))

function start(screenId: string, lang: Lang = 'en', values: Record<string, string> = {}) {
  const session = createSession(pack)
  const ctx = { screen: pack.screens.find((s) => s.id === screenId)!, lang, values }
  /** Says something and applies any approved change, as the page would. */
  const say = (text: string): Out => {
    const out = session.hear(text, ctx)
    if (out.act?.value !== undefined) values[out.act.fieldId] = out.act.value
    return out
  }
  return { session, ctx, values, say }
}

const ANSWERS: Record<Lang, [string, string, string][]> = {
  en: [
    ['name', 'my name is Sarthak Roy', 'Sarthak Roy'],
    ['business', 'I have a tailoring shop', 'tailoring shop'],
    ['loan_amount', 'twenty thousand rupees', '20000'],
    ['purpose', 'for a sewing machine', 'equipment'],
    ['monthly_income', 'fifteen thousand', '15000'],
    ['tenure', 'one year', '12'],
  ],
  hi: [
    ['name', 'मेरा नाम सुनीता है', 'सुनीता'],
    ['business', 'सिलाई की दुकान', 'सिलाई की दुकान'],
    ['loan_amount', 'बीस हज़ार रुपये', '20000'],
    ['purpose', 'सिलाई मशीन', 'equipment'],
    ['monthly_income', 'पंद्रह हज़ार', '15000'],
    ['tenure', 'बारह महीने', '12'],
  ],
  bn: [
    ['name', 'আমার নাম সুনীতা', 'সুনীতা'],
    ['business', 'দর্জির দোকান', 'দর্জির দোকান'],
    ['loan_amount', 'বিশ হাজার টাকা', '20000'],
    ['purpose', 'সেলাই মেশিন', 'equipment'],
    ['monthly_income', 'পনেরো হাজার', '15000'],
    ['tenure', 'বারো মাস', '12'],
  ],
}
const YES: Record<Lang, string> = { en: 'yes', hi: 'हाँ', bn: 'হ্যাঁ' }

describe('do it for me', () => {
  it.each(['en', 'hi', 'bn'] as const)('fills the whole loan form by voice in %s, one yes at a time', (lang) => {
    const { session, ctx, values, say } = start('loan', lang)
    session.choose('do', ctx)
    for (const [id, spoken, value] of ANSWERS[lang]) {
      const asked = say(spoken)
      expect([id, asked.act, asked.highlight, session.waiting]).toEqual([id, undefined, id, true])
      expect(values[id]).toBeUndefined()
      expect(say(YES[lang]).act).toMatchObject({ fieldId: id, value })
      session.prompt(ctx)
    }
    expect(session.waiting).toBe(true) // now offering to press Continue
    expect(say(YES[lang]).act).toMatchObject({ fieldId: 'loan_next', action: 'next' })
  })

  it.each(['no', '', 'hmm', 'maybe', 'what is this'])('changes nothing after "%s"', (reply) => {
    const { session, ctx, values, say } = start('loan')
    session.choose('do', ctx)
    say('my name is Sarthak Roy')
    expect(say(reply).act).toBeUndefined()
    expect(say('yes').act).toBeUndefined()
    expect(values.name).toBeUndefined()
  })

  it('accepts a bare answer to the question it just asked', () => {
    const { session, ctx, say } = start('loan')
    session.choose('do', ctx)
    expect(say('Sarthak Roy')).toMatchObject({ highlight: 'name', say: 'Shall I put Sarthak Roy in Your name? Say yes or no.' })
    expect(say('yes').act).toMatchObject({ fieldId: 'name', value: 'Sarthak Roy' })
  })

  it('takes a named field over the one it asked about', () => {
    const { session, ctx, say } = start('loan')
    session.choose('do', ctx)
    expect(say('I need twenty thousand rupees').highlight).toBe('loan_amount')
    say('no')
    expect(say('I earn 15000 a month').highlight).toBe('monthly_income')
  })

  it('does not treat "continue" as a name', () => {
    const { session, ctx, say } = start('loan')
    session.choose('do', ctx)
    expect(say('continue').highlight).toBe('loan_next')
  })

  it('drops a pending change when the screen changes', () => {
    const { session, ctx, say } = start('loan')
    session.choose('do', ctx)
    say('my name is Sarthak Roy')
    ctx.screen = pack.screens.find((s) => s.id === 'ekyc')!
    expect(session.answer(true, ctx).act).toBeUndefined()
  })

  it.each([
    ['ekyc', 'my otp is 123456'],
    ['mandate', 'approve it'],
    ['mandate', 'I allow auto debit'],
    ['kfs', 'sign it for me'],
    ['kfs', 'I understood the terms'],
  ])('never acts on the protected step: %s "%s"', (screen, text) => {
    const { session, ctx, say } = start(screen)
    session.choose('do', ctx)
    expect(say(text).act).toBeUndefined()
    expect(say('yes').act).toBeUndefined()
  })
})

describe('show me', () => {
  it('highlights and never acts', () => {
    const { session, ctx, say } = start('loan')
    session.choose('guide', ctx)
    const out = say('my name is Sarthak Roy')
    expect(out).toMatchObject({ highlight: 'name' })
    expect(session.waiting).toBe(false)
    expect(say('yes').act).toBeUndefined()
  })

  it('is what an unclear choice gives', () => {
    const { session, say } = start('loan')
    say('my name is Sarthak Roy')
    expect(session.mode).toBe('guide')
    expect(session.waiting).toBe(false)
  })

  it('can be switched by voice, which also drops a pending change', () => {
    const { session, say } = start('loan')
    say('you do it')
    expect(session.mode).toBe('do')
    say('my name is Sarthak Roy')
    expect(say('show me').act).toBeUndefined()
    expect(session.mode).toBe('guide')
  })
})

describe('key fact statement', () => {
  const values = { loan_amount: '20000', tenure: '12' }

  it('reads the terms, asks for the instalment and checks the answer', () => {
    const { session, ctx, say } = start('kfs', 'en', { ...values })
    const out = session.choose('guide', ctx)
    expect(out.say).toContain('one thousand eight hundred ninety-one rupees')
    expect(out.say).toContain('28.7%')
    expect(out.say).toContain(pack.ui.checkEmi.en)
    expect(say('1891').say).toContain(pack.ui.checkRight.en)
  })

  it('corrects a wrong instalment', () => {
    const { session, ctx, say } = start('kfs', 'en', { ...values })
    session.choose('guide', ctx)
    expect(say('two thousand').say).toContain('one thousand eight hundred ninety-one')
  })
})
