// "Do it for me" on a bank's form: what may be filled, how each answer is shown, cancel, confirmation, and that submit is never pressed.
// Boxes here are plain objects that look like inputs; nothing needs a browser.
import { describe, expect, it } from 'vitest'
import { validatePack } from '../web/src/journey.ts'
import type { Pack, SiteForm } from '../web/src/journey.ts'
import { put, refuses } from '../web/src/embed/fill.ts'
import type { Box } from '../web/src/embed/fill.ts'
import { startForm } from '../web/src/embed/forms.ts'
import type { Turn } from '../web/src/embed/forms.ts'
import { keyOf, replyFor, siteAsk } from '../web/src/embed/siteVoice.ts'
import { choices } from '../server/keyed.ts'
import { sitePack } from './sitePack.ts'

interface Fake extends Box { events: string[]; clicks: number; click(): void }
function box(over: Partial<Box> & { matchesOnly?: string[] } = {}): Fake {
  const { matchesOnly = [], ...rest } = over
  const fake: Fake = {
    value: '', tagName: 'INPUT', type: 'text', events: [], clicks: 0,
    matches: (selector) => matchesOnly.includes(selector),
    getAttribute: () => null,
    dispatchEvent(event: Event) { fake.events.push(event.type); return true },
    click() { fake.clicks++ },
    ...rest,
  }
  return fake
}

const pack = sitePack()
const form = pack.site!.forms![0]

function page(extra: Record<string, Fake> = {}) {
  const boxes: Record<string, Fake> = { '#payee': box({ value: 'old name' }), '#amount': box({ type: 'number', value: '10' }), '#purpose': box({ tagName: 'SELECT', type: 'select-one', value: 'rent' }), '#pay-submit': box({ tagName: 'BUTTON', type: 'submit' }), ...extra }
  const looked: string[] = []
  const find = (selector: string) => (looked.push(selector), boxes[selector] ?? null)
  return { boxes, looked, find }
}
const says = (turn: Turn) => turn.steps.map((step) => step.say).join(' | ')
const lit = (turn: Turn) => turn.steps.flatMap((step) => (step.light ? [step.light] : []))

describe('which boxes a pack may list', () => {
  const check = (change: (p: Pack) => void) => {
    const copy = sitePack()
    change(copy)
    return validatePack(copy).join(' | ')
  }
  const first = (p: Pack) => p.site!.forms![0]
  it('accepts a form of text, number and select boxes', () => {
    expect(validatePack(pack)).toEqual([])
  })
  it('refuses a secret, a tick or a file as a fillable box, by name, by type or by the pack\'s own protect list', () => {
    for (const selector of ['#password', '#login-password', '#otp', '#otp-code', '#pin', '#cvv', '#aadhaar', '#aadhaar-number', '#pan', '#consent', '#esign', '#mandate-approve', '#card-number', '#token'])
      expect(check((p) => { first(p).fields[0].selector = selector }), selector).toContain('protected')
    expect(check((p) => { p.site!.protect = ['#payee'] })).toContain('protected')
    for (const type of ['password', 'checkbox', 'file', 'radio', 'otp', 'button']) expect(check((p) => { (first(p).fields[0] as { type: string }).type = type })).toContain('type')
  })
  it('refuses bad shapes and caps', () => {
    expect(check((p) => { first(p).fields[0].selector = 'input.name' })).toContain('selector')
    expect(check((p) => { first(p).fields[0].selector = '#payee, #amount' })).toContain('selector')
    expect(check((p) => { first(p).submit = 'button' })).toContain('submit')
    expect(check((p) => { first(p).submit = '#amount' })).toContain('submit button')
    expect(check((p) => { first(p).page = 'nowhere' })).toContain('no such page')
    expect(check((p) => { first(p).fields = [] })).toContain('1 to 20')
    expect(check((p) => { first(p).fields = Array.from({ length: 21 }, (_, i) => ({ selector: `#f${i}`, label: { hi: 'क', en: 'a' }, type: 'text' as const })) })).toContain('1 to 20')
    expect(check((p) => { first(p).fields[2].options = [] })).toContain('1 to 30')
    expect(check((p) => { first(p).fields[0].options = [{ value: 'a', label: { hi: 'क', en: 'a' } }] })).toContain('only a select')
    expect(check((p) => { delete (first(p).fields[0].label as Partial<Record<'hi' | 'en', string>>).hi })).toContain('missing hi text')
    expect(check((p) => { p.site!.forms = [first(p), { ...first(p) }] })).toContain('unique')
    expect(check((p) => { p.site!.forms = Array.from({ length: 31 }, (_, i) => ({ ...first(p), id: `f${i}` })) })).toContain('at most 30')
    expect(check((p) => { first(p).fields[1].selector = '#payee' })).toContain('used twice')
  })
})

describe('writing into a box', () => {
  it('types the answer and tells the page with input and change events, and nothing else', () => {
    const target = box()
    expect(put(target, 'hello')).toBe(true)
    expect(target.value).toBe('hello')
    expect(target.events).toEqual(['input', 'change'])
    expect(target.clicks).toBe(0)
  })
  it('refuses a password, one-time code, card number, file, tick, hidden, locked, protected or non-form element and changes nothing', () => {
    const secret = (over: Partial<Box> & { matchesOnly?: string[] }) => box({ value: 'keep', ...over })
    const refused = [
      secret({ type: 'password' }), secret({ type: 'PASSWORD' }), secret({ getAttribute: (n) => (n === 'autocomplete' ? 'one-time-code' : null) }),
      secret({ getAttribute: (n) => (n === 'autocomplete' ? 'cc-number' : null) }), secret({ getAttribute: (n) => (n === 'autocomplete' ? 'new-password' : null) }),
      secret({ type: 'file' }), secret({ type: 'checkbox' }), secret({ type: 'radio' }), secret({ type: 'hidden' }), secret({ type: 'submit' }),
      secret({ readOnly: true }), secret({ disabled: true }), secret({ tagName: 'DIV' }), secret({ tagName: 'BUTTON' }), secret({ matchesOnly: ['#otp'] }),
    ]
    for (const target of refused) {
      expect(refuses(target, ['#otp'])).toBe(true)
      expect(put(target, 'x', ['#otp'])).toBe(false)
      expect(target.value).toBe('keep')
      expect(target.events).toEqual([])
    }
  })
  it('lets an ordinary text box, number box, textarea and select through', () => {
    for (const target of [box(), box({ type: 'number' }), box({ tagName: 'TEXTAREA', type: 'textarea' }), box({ tagName: 'SELECT', type: 'select-one' }), box({ type: 'email' })])
      expect(refuses(target)).toBe(false)
  })
})

describe('filling a form for the customer', () => {
  const run = (lang: 'en' | 'hi' = 'en') => {
    const world = page()
    const flow = startForm(pack, form, () => lang, world.find)
    return { world, flow, ...world }
  }

  it('asks each box, fills and shows each answer as given, reads it all back with each box lit, and on yes lights submit without pressing it', () => {
    const { boxes, looked, flow } = run()
    const begun = flow.begin()
    expect(says(begun)).toContain('Please tell me the name.')
    expect(lit(begun)).toEqual(['#payee'])
    // Nothing is written until the customer answers.
    expect(boxes['#payee'].value).toBe('old name')

    expect(lit(flow.hear('Sunita Devi'))).toEqual(['#amount'])
    expect(boxes['#payee'].value).toBe('Sunita Devi')
    const asked = flow.hear('five thousand rupees')
    expect(boxes['#amount'].value).toBe('5000')
    expect(says(asked)).toContain('Please choose the purpose: Rent, Electricity')
    expect(boxes['#amount'].events).toEqual(['input', 'change'])

    const review = flow.hear('electricity')
    expect(boxes['#purpose'].value).toBe('power')
    expect(lit(review)).toEqual(['#payee', '#amount', '#purpose'])
    expect(says(review)).toContain('Name: Sunita Devi')
    expect(says(review)).toContain('Amount: 5000')
    expect(says(review)).toContain('Purpose: Electricity')
    expect(review.end).toBeUndefined()

    const done = flow.hear('yes')
    expect(done.end).toBe('finished')
    expect(lit(done)).toEqual(['#pay-submit'])
    expect(done.steps.at(-1)).toMatchObject({ mine: true })
    expect(says(done)).toContain('press the lit button yourself')
    // Left filled, and the submit button was only lit: never looked up for pressing, never clicked, never given an event.
    expect(boxes['#payee'].value).toBe('Sunita Devi')
    expect(boxes['#pay-submit'].clicks).toBe(0)
    expect(boxes['#pay-submit'].events).toEqual([])
    expect(looked).not.toContain('#pay-submit')
  })

  it('takes the answer out of a sentence: "my name is ..." fills the name, not the sentence', () => {
    for (const [said, wanted] of [['my name is Sunita Devi', 'Sunita Devi'], ["it's Sunita Devi", 'Sunita Devi'], ['call me Sunita', 'Sunita'], ['Sunita Devi', 'Sunita Devi'], ['the name is Sunita.', 'Sunita']]) {
      const { boxes, flow } = run()
      flow.begin()
      flow.hear(said)
      expect(boxes['#payee'].value, said).toBe(wanted)
    }
    const hindi = run('hi')
    hindi.flow.begin()
    hindi.flow.hear('मेरा नाम सुनीता देवी है')
    expect(hindi.boxes['#payee'].value).toBe('सुनीता देवी')
  })

  it('puts every box back on cancel, at any point', () => {
    for (const stopAt of [0, 1, 2, 3]) {
      const { boxes, flow } = run()
      flow.begin()
      const answers = ['Sunita Devi', '5000', 'rent']
      for (const answer of answers.slice(0, stopAt)) flow.hear(answer)
      const turn = flow.hear('cancel')
      expect(turn.end).toBe('cancelled')
      expect(says(turn)).toContain('back to how they were')
      expect([boxes['#payee'].value, boxes['#amount'].value, boxes['#purpose'].value]).toEqual(['old name', '10', 'rent'])
    }
  })

  it('puts every box back when the card is closed before a yes', () => {
    const { boxes, flow } = run()
    flow.begin()
    flow.hear('Sunita')
    flow.hear('900')
    flow.cancel()
    expect([boxes['#payee'].value, boxes['#amount'].value]).toEqual(['old name', '10'])
  })

  it('keeps nothing but a clear yes: no, unclear and a question all fail to confirm', () => {
    for (const reply of ['no', 'hmm', 'अच्छा', 'is it right?', 'maybe later']) {
      const { flow } = run()
      flow.begin()
      for (const answer of ['Sunita', '800', 'rent']) flow.hear(answer)
      const turn = flow.hear(reply)
      expect(turn.end, reply).toBeUndefined()
      expect(says(turn), reply).toContain('What would you like to change')
    }
    // The wish to change goes on until the customer says which one; unclear answers never undo what is filled, only "cancel" does.
    const { boxes, flow } = run()
    flow.begin()
    for (const answer of ['Sunita', '800', 'rent']) flow.hear(answer)
    flow.hear('no')
    expect(says(flow.hear('hmm'))).toContain('not sure')
    expect(flow.hear('hmm').end).toBeUndefined()
    expect(boxes['#payee'].value).toBe('Sunita')
    expect(flow.hear('cancel').end).toBe('cancelled')
    expect(boxes['#payee'].value).toBe('old name')
  })

  it('counts the owner-approved short yes words as yes', () => {
    for (const reply of ['ok', 'sure', 'go ahead', 'हाँ', 'ठीक है']) {
      const { flow } = run()
      flow.begin()
      for (const answer of ['Sunita', '800', 'rent']) flow.hear(answer)
      expect(flow.hear(reply).end, reply).toBe('finished')
    }
  })

  it('changes one box after the read-back by its name, then reads everything back again', () => {
    const { boxes, flow } = run()
    flow.begin()
    for (const answer of ['Sunita', '800', 'rent']) flow.hear(answer)
    const again = flow.hear('change the amount')
    expect(lit(again)).toEqual(['#amount'])
    const review = flow.hear('1200')
    expect(boxes['#amount'].value).toBe('1200')
    expect(says(review)).toContain('Amount: 1200')
    expect(flow.hear('yes').end).toBe('finished')
    // Cancelling afterwards would still restore the very first values.
  })

  it('restores the first values even after a box was changed twice', () => {
    const { boxes, flow } = run()
    flow.begin()
    for (const answer of ['Sunita', '800', 'rent']) flow.hear(answer)
    flow.hear('amount')
    flow.hear('900')
    flow.hear('no')
    flow.hear('cancel')
    expect(boxes['#amount'].value).toBe('10')
  })

  it('asks a box again once, then leaves an optional one empty and hands a required one to the customer', () => {
    const { boxes, flow } = run()
    flow.begin()
    flow.hear('Sunita')
    flow.hear('800')
    expect(says(flow.hear('blah blah'))).toContain('Please choose the purpose')
    const skipped = flow.hear('mumble mumble')
    expect(says(skipped)).toContain('skipping it')
    expect(boxes['#purpose'].value).toBe('rent')
    expect(says(skipped)).toContain('Name: Sunita')

    const second = run()
    second.flow.begin()
    second.flow.hear('Sunita')
    expect(says(second.flow.hear('no idea'))).toContain('Sorry')
    const out = second.flow.hear('still no idea')
    expect(out.end).toBeUndefined()
    expect(says(out)).toContain('type it in the lit box')
    expect(lit(out)).toEqual(['#amount'])
    expect(second.boxes['#payee'].value).toBe('Sunita')
  })

  it('goes back to the box before, never writing the words, and does not ask the later ones twice', () => {
    const { boxes, flow } = run()
    flow.begin()
    flow.hear('Sunita')
    expect(lit(flow.hear('go back'))).toEqual(['#payee'])
    expect(boxes['#payee'].value).toBe('Sunita')
    expect(lit(flow.hear('Ravi'))).toEqual(['#amount'])
    expect(boxes['#payee'].value).toBe('Ravi')
    flow.hear('800')
    expect(lit(flow.hear('change the name'))).toEqual(['#payee'])
    expect(lit(flow.hear('Asha'))).toEqual(['#purpose'])
  })

  it('takes a correction that already says the new value', () => {
    const { boxes, flow } = run()
    flow.begin()
    for (const answer of ['Sunita', '800', 'rent']) flow.hear(answer)
    const fixed = flow.hear('change the amount to 1200')
    expect(boxes['#amount'].value).toBe('1200')
    expect(says(fixed)).toContain('Amount: 1200')
  })

  it('lets an optional box be skipped by saying skip, but not a required one', () => {
    const { boxes, flow } = run()
    flow.begin()
    flow.hear('Sunita')
    expect(says(flow.hear('skip'))).toContain('cannot be skipped')
    flow.hear('700')
    expect(says(flow.hear('skip'))).toContain('skipping it')
    expect(boxes['#purpose'].value).toBe('rent')
  })

  it('never writes what sounds like a secret, and answers with the warning instead', () => {
    const { boxes, flow } = run()
    flow.begin()
    const turn = flow.hear('my otp is 123456')
    expect(turn.steps[0].say).toBe(pack.ui.bvSecret.en)
    expect(boxes['#payee'].value).toBe('old name')
  })

  it('does not touch a listed box that is really a password, one-time code, file or tick on the page, and says so', () => {
    for (const hidden of [box({ type: 'password', value: 'secret' }), box({ getAttribute: (n) => (n === 'autocomplete' ? 'one-time-code' : null), value: 'secret' }), box({ type: 'file' }), box({ type: 'checkbox' })]) {
      const world = page({ '#payee': hidden })
      const flow = startForm(pack, form, () => 'en', world.find)
      const begun = flow.begin()
      expect(says(begun)).toContain("I can't fill in Name")
      expect(says(begun)).toContain('Please tell me the amount.')
      flow.hear('1000')
      flow.hear('rent')
      expect(hidden.value === 'secret' || hidden.value === '').toBe(true)
      expect(hidden.events).toEqual([])
    }
  })

  it('does not touch a box the pack lists as protected', () => {
    const copy = structuredClone(pack)
    copy.site!.protect = ['#payee']
    const world = page({ '#payee': box({ matchesOnly: ['#payee'], value: 'old name' }) })
    const flow = startForm(copy, copy.site!.forms![0], () => 'en', world.find)
    expect(says(flow.begin())).toContain("I can't fill in Name")
    flow.hear('1000')
    expect(world.boxes['#payee'].value).toBe('old name')
    expect(world.boxes['#payee'].events).toEqual([])
  })

  it('says it cannot find the form when none of its boxes are on the page', () => {
    const flow = startForm(pack, form, () => 'en', () => null)
    const turn = flow.begin()
    expect(says(turn)).toContain("can't find")
    expect(turn.end).toBe('cancelled')
  })

  it('works in Hindi: Hindi questions, Hindi numbers and Hindi yes, cancel and change', () => {
    const { boxes, flow } = run('hi')
    expect(says(flow.begin())).toContain('नाम बताइए')
    flow.hear('सुनीता देवी')
    flow.hear('पाँच हज़ार रुपये')
    expect(boxes['#amount'].value).toBe('5000')
    const review = flow.hear('बिजली')
    expect(boxes['#purpose'].value).toBe('power')
    expect(says(review)).toContain('रकम: 5000')
    expect(flow.hear('रकम बदलनी है').steps[0].say).toContain('रकम')
    flow.hear('सात सौ')
    expect(boxes['#amount'].value).toBe('700')
    expect(flow.hear('हाँ').end).toBe('finished')
    const other = run('hi')
    other.flow.begin()
    other.flow.hear('सुनीता')
    expect(other.flow.hear('रद्द करो').end).toBe('cancelled')
    expect(other.boxes['#payee'].value).toBe('old name')
  })
})

describe('asking for a form', () => {
  const ask = (text: string, here?: string) => siteAsk(pack, 'en', text, '1800', here)
  it('"do it for me" means the form on the page that is open', () => {
    expect(ask('do it for me', 'bills')).toMatchObject({ kind: 'form', form: { id: 'pay' } })
    expect(ask('fill the form for me', 'bills')).toMatchObject({ kind: 'form' })
    expect(ask('do it for me', 'home')).not.toMatchObject({ kind: 'form' })
    expect(ask('do it for me')).not.toMatchObject({ kind: 'form' })
  })
  it('the form can be named, wherever the customer is', () => {
    expect(ask('open the payment form', 'home')).toMatchObject({ kind: 'form', page: { id: 'bills' } })
  })
  it('carries across a page load by a short name', () => {
    const reply = ask('payment form')!
    expect(keyOf(reply)).toBe('form:pay')
    expect(replyFor(pack, 'form:pay')).toEqual(reply)
    expect(replyFor(pack, 'form:nope')).toBeNull()
  })
  it('is one of the options the model may choose, by the same name', () => {
    expect(choices(pack).map((c) => c.id)).toContain('form:pay')
  })
})

// Typed so a form missing from the pack type fails to compile.
const _typed: SiteForm = form
void _typed
