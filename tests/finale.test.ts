import { checkAnswer, checkField, knowledge, openKeyed } from '../server/keyed.ts'
import { openDb } from '../server/db.ts'
import { openTenants } from '../server/tenants.ts'
import { helperAsk } from '../web/src/embed/helpers.ts'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Pack, SiteForm } from '../web/src/journey.ts'
import { forVoice, indianNumbers } from '../web/src/sathi/speech.ts'
import { startForm, yearsMonths } from '../web/src/embed/forms.ts'

describe('money and time said the Indian way', () => {
  it('says lakh and crore, and leaves a PIN code alone', () => {
    expect(indianNumbers('Amount: 5,50,000.', 'en')).toBe('Amount: 5 lakh 50 thousand.')
    expect(indianNumbers('₹3,30,860.42', 'en')).toBe('₹3 lakh 30 thousand 860.42')
    expect(forVoice('राशि 1,25,00,000 है', 'hi')).toContain('1 करोड़ 25 लाख')
    expect(indianNumbers('PIN 713304, 12 months', 'en')).toBe('PIN 713304, 12 months')
  })
  it('says a tenure in years and months', () => {
    expect(yearsMonths(42, 'en')).toBe('3 years 6 months')
    expect(yearsMonths(12, 'en')).toBe('1 year')
    expect(yearsMonths(6, 'hi')).toBe('6 महीने')
  })
})

describe('answers from the finale run', () => {
  const pack = JSON.parse(readFileSync(new URL('./fixtures/journey.json', import.meta.url), 'utf8')) as Pack
  const form = (fields: SiteForm['fields']): SiteForm => ({ id: 'f', page: 'p', submit: '#go', fields })
  const run = (field: SiteForm['fields'][number]) => {
    const box = { tagName: 'INPUT', type: 'text', value: '', getAttribute: () => null, matches: () => false, dispatchEvent: () => true, closest: () => null }
    const flow = startForm(pack, form([field]), () => 'en', () => box as never, 'do')
    flow.begin()
    return { box, flow }
  }
  const emi = { selector: '#al-emis', label: { hi: 'EMI', en: 'Existing EMIs per month' }, type: 'number' as const, required: true }
  const line2 = { selector: '#al-addr2', label: { hi: 'पता 2', en: 'Address line 2' }, type: 'text' as const }
  it('takes "none" or "0" as no EMIs', () => {
    for (const said of ['none', '0', 'कुछ नहीं', 'নেই']) {
      const { box, flow } = run(emi)
      flow.hear(said)
      expect(box.value, said).toBe('0')
    }
  })
  it('skips an optional box instead of typing the words into it', () => {
    for (const said of ['কিছু নেই', 'skip it', 'nothing', 'कुछ नहीं']) {
      const { box, flow } = run(line2)
      flow.hear(said)
      expect(box.value, said).toBe('')
    }
  })
  it('takes "everything is fine" at the read-back as done, in English and Bengali', () => {
    for (const said of ["Everything's fine.", 'সব ঠিক আছে।', 'না, আমি পরিবর্তন করতে চাই না।']) {
      const { flow } = run(line2)
      flow.hear('near the park')
      expect(flow.hear(said).end, said).toBe('finished')
    }
  })
})

describe('the same words in every spoken language', () => {
  const pack = JSON.parse(readFileSync(new URL('./fixtures/journey.json', import.meta.url), 'utf8')) as Pack
  const line2 = { selector: '#al-addr2', label: { hi: 'पता 2', en: 'Address line 2' }, type: 'text' as const }
  const run = () => {
    const box = { tagName: 'INPUT', type: 'text', value: '', getAttribute: () => null, matches: () => false, dispatchEvent: () => true, closest: () => null }
    const flow = startForm(pack, { id: 'f', page: 'p', submit: '#go', fields: [line2] }, () => 'en', () => box as never, 'do')
    flow.begin()
    return { box, flow }
  }
  it('skips an optional box', () => {
    for (const said of ['रहने दो', 'লাগবে না', 'काही नाही', 'ਰਹਿਣ ਦਿਓ', 'છોડી દો', 'କିଛି ନାହିଁ', 'வேண்டாம்', 'వద్దు', 'ಬೇಡ', 'വേണ്ട', 'کچھ نہیں']) {
      const { box, flow } = run()
      flow.hear(`${said}.`)
      expect(box.value, said).toBe('')
    }
  })
  it('takes "everything is fine" as done, but never its opposite', () => {
    for (const said of ['सब कुछ ठीक है', 'সবকিছু ঠিক আছে', 'सगळं ठीक आहे', 'ਸਭ ਸਹੀ ਹੈ', 'બધું બરાબર છે', 'ସବୁ ଠିକ୍ ଅଛି', 'எல்லாம் சரி', 'అంతా సరిగ్గా ఉంది', 'ಎಲ್ಲವೂ ಸರಿ', 'എല്ലാം ശരി', 'سب ٹھیک ہے']) {
      const { flow } = run()
      flow.hear('near the park')
      expect(flow.hear(said).end, said).toBe('finished')
    }
    for (const said of ['सब ठीक नहीं है', 'সব ঠিক নেই', 'everything is not fine']) {
      const { flow } = run()
      flow.hear('near the park')
      expect(flow.hear(said).end, said).toBeUndefined()
    }
  })
})

describe('deleting the kept chats by voice', () => {
  it('is asked for only by the whole sentence', () => {
    for (const said of ['Delete my chats', 'please clear the chat history', 'मेरी चैट डिलीट कर दो', 'আমার চ্যাট মুছে ফেলো']) expect(helperAsk(said)).toEqual({ kind: 'forget' })
    for (const said of ['delete my account', 'remove payee', 'show my transaction history', 'clear']) expect(helperAsk(said)).toBeNull()
  })
})

describe('only the answer goes in the box', () => {
  const said = (utterance: string, value: string, kind = 'answer') => checkField(JSON.stringify({ kind, value }), utterance)
  it('takes the name out of a sentence in any script', () => {
    expect(said('নামটা হবে দেবাঙ্গন গাঙ্গুলি।', 'Debangan Ganguli')).toEqual({ kind: 'answer', value: 'Debangan Ganguli' })
    expect(said('the name will be Debangan Ganguly', 'Debangan Ganguly')).toEqual({ kind: 'answer', value: 'Debangan Ganguly' })
  })
  it('refuses words the customer did not say, other scripts and junk', () => {
    expect(said('the name is Ravi', 'Ravi Kumar')).toEqual({ kind: 'other' })
    expect(said('নাম রবি', 'রবি')).toEqual({ kind: 'other' })
    expect(checkField('not json', 'x')).toEqual({ kind: 'other' })
    expect(said('what is this box', '', 'question')).toEqual({ kind: 'question' })
    expect(said('to pay through UPI', '', 'request')).toEqual({ kind: 'request' })
    expect(checkField(JSON.stringify({ kind: 'answer' }), 'to my mom', false)).toEqual({ kind: 'answer' })
  })
})

describe('asking the model what a sentence puts in a box', () => {
  const pack = { site: { forms: [{ id: 'f', fields: [{ selector: '#name', type: 'text', label: { en: 'Payee name', hi: 'नाम' } }, { selector: '#amt', type: 'number', label: { en: 'Amount', hi: 'राशि' } }] }] } } as never
  const model = (async () => new Response(JSON.stringify({ choices: [{ message: { content: '{"kind":"answer","value":"Debangan Ganguli"}' } }] }))) as unknown as typeof fetch
  it('reads the answer for a box of words the pack lists, and no other', async () => {
    const keyed = openKeyed({ openrouter: 'test' }, model)
    expect(await keyed.field(pack, 'নাম দেবাঙ্গন গাঙ্গুলি', 'f', '#name')).toEqual({ kind: 'answer', value: 'Debangan Ganguli' })
    expect(await keyed.field(pack, 'x', 'f', '#none')).toEqual({ error: 'failed' })
    expect(await keyed.field(pack, 'x', 'f', '#password')).toEqual({ error: 'failed' })
  })
})

describe('answering from the bank’s own facts', () => {
  const facts = 'Q: Fee?\nA: IMPS up to 5,00,000 rupees, fee 0 to 15 rupees. FD 12 months 7.1 percent.'
  const check = (answer: string, found = true) => checkAnswer(JSON.stringify({ found, answer }), facts, 'what is the FD rate').answer
  it('keeps an answer whose figures the facts hold, in any script’s digits', () => {
    expect(check('12 months FD 7.1 percent.')).toBeTruthy()
    expect(check('IMPS ৫,০০,০০০ টাকা পর্যন্ত, fee ১৫ টাকা।')).toBeTruthy()
    expect(check('IMPS ५,००,००० रुपये तक।')).toBeTruthy()
  })
  it('refuses a made-up figure, a link, or nothing found', () => {
    expect(check('The FD rate is 8.5 percent.')).toBeNull()
    expect(check('২০০০ টাকা')).toBeNull()
    expect(check('See www.example.com')).toBeNull()
    expect(check('12 months', false)).toBeNull()
  })
})

describe('the source of truth added in Sathi Admin', () => {
  it('is kept per bank and becomes part of what answers come from', async () => {
    const tenants = openTenants(await openDb({ DB_PATH: ':memory:' }), () => 5000)
    const { id } = (await tenants.add('Demo', 'https://demo-bank.example')) as { id: number }
    expect(await tenants.facts(id)).toEqual({ text: '', updated: null })
    expect(await tenants.setFacts(id, ' Branch opens at 10. ')).toEqual([])
    expect(await tenants.facts(id)).toEqual({ text: 'Branch opens at 10.', updated: 5000 })
    expect(await tenants.setFacts(id, 'x'.repeat(20_001))).toHaveLength(1)
    expect(await tenants.setFacts(99, 'x')).toEqual(['no such bank'])
    expect(knowledge({ app: { en: 'Demo' } } as never, 'Branch opens at 10.')).toContain('Branch opens at 10.')
  })
})
