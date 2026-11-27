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
    for (const act of out.acts ?? []) if (act.value !== undefined) values[act.fieldId] = act.value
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
  /** Answers every loan question and returns the read-back. */
  function answerAll(lang: Lang = 'en') {
    const kit = start('loan', lang)
    let out = kit.session.choose('do', kit.ctx)
    for (const [id, spoken] of ANSWERS[lang]) {
      expect(out.highlight).toBe(id)
      out = kit.say(spoken)
      expect(out.acts).toBeUndefined()
    }
    expect(kit.values).toEqual({})
    return { ...kit, review: out }
  }

  it.each(['en', 'hi', 'bn'] as const)('asks every question in %s, then fills all after one yes', (lang) => {
    const { session, ctx, values, say, review } = answerAll(lang)
    for (const [id] of ANSWERS[lang]) expect(review.say).toContain(ctx.screen.fields.find((f) => f.id === id)!.label[lang])
    expect(review.say).toContain(pack.ui.reviewConfirm[lang])
    expect(session.waiting).toBe(true)
    const done = say(YES[lang])
    expect(done.acts!.map((a) => [a.fieldId, a.value])).toEqual(ANSWERS[lang].map(([id, , value]) => [id, value]))
    expect(done.acts!.every((a) => a.line)).toBe(true)
    expect(values).toEqual(Object.fromEntries(ANSWERS[lang].map(([id, , value]) => [id, value])))
    session.prompt(ctx)
    expect(session.waiting).toBe(true) // now offering to press Continue
    expect(say(YES[lang]).acts).toMatchObject([{ fieldId: 'loan_next', action: 'next' }])
  })

  it.each(['no', 'hmm', 'maybe', 'ok'])('fills nothing after "%s", and a later yes only reads the list again', (reply) => {
    const { say, values } = answerAll()
    expect(say(reply).say).toBe(pack.ui.whichChange.en)
    const again = say('yes')
    expect(again.acts).toBeUndefined()
    expect(again.say).toContain(pack.ui.reviewConfirm.en)
    expect(values).toEqual({})
  })

  it('takes a correction and reads everything back again', () => {
    const { say, values } = answerAll()
    const fixed = say('no my income is 20000')
    expect(fixed.acts).toBeUndefined()
    expect(fixed.say).toContain('twenty thousand')
    say('yes')
    expect(values.monthly_income).toBe('20000')
  })

  it('asks a named question again', () => {
    const { say, values } = answerAll()
    say('no')
    expect(say('name').highlight).toBe('name')
    expect(say('Sunita Das').say).toContain('Sunita Das')
    say('yes')
    expect(values.name).toBe('Sunita Das')
  })

  it.each(['yes', 'no', 'হ্যাঁ'])('does not take "%s" as an answer to a question', (reply) => {
    const { session, ctx, say } = start('loan')
    session.choose('do', ctx)
    expect(say(reply)).toMatchObject({ highlight: 'name' })
    expect(say('yes').acts).toBeUndefined()
    expect(session.waiting).toBe(false)
  })

  it('keeps an answer to a question other than the one asked', () => {
    const { session, ctx, say } = start('loan')
    session.choose('do', ctx)
    expect(say('I earn 15000 a month')).toMatchObject({ highlight: 'name' })
    expect(session.waiting).toBe(false)
  })

  it('does not treat "continue" as a name', () => {
    const { session, ctx, say } = start('loan')
    session.choose('do', ctx)
    expect(say('continue').highlight).toBe('loan_next')
  })

  it('drops the answers when the screen changes', () => {
    const { session, ctx } = answerAll()
    ctx.screen = pack.screens.find((s) => s.id === 'ekyc')!
    expect(session.answer(true, ctx).acts).toBeUndefined()
    session.enter(ctx)
    ctx.screen = pack.screens.find((s) => s.id === 'loan')!
    expect(session.enter(ctx).highlight).toBe('name')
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
    expect(say(text).acts).toBeUndefined()
    expect(say('yes').acts).toBeUndefined()
  })
})

describe('show me', () => {
  it('highlights and never acts', () => {
    const { session, ctx, say } = start('loan')
    session.choose('guide', ctx)
    const out = say('my name is Sarthak Roy')
    expect(out).toMatchObject({ highlight: 'name' })
    expect(session.waiting).toBe(false)
    expect(say('yes').acts).toBeUndefined()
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
    expect(say('show me').acts).toBeUndefined()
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
