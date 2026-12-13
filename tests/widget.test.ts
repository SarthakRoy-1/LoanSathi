// The widget's own decisions: whose name to use, what to do when the server fails, what of the chat is kept, and how a form is
// offered, guided and filled. Pure logic; no browser, microphone or server.
import { readdirSync, readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Box } from '../web/src/embed/fill.ts'
import { FAILURES, needsTap, REST_MS, service } from '../web/src/embed/fallback.ts'
import { startForm } from '../web/src/embed/forms.ts'
import type { Turn } from '../web/src/embed/forms.ts'
import { history, MOST_LINES } from '../web/src/embed/history.ts'
import { formFor, intentReply, isPlainAsk, offerAnswer, siteAsk } from '../web/src/embed/siteVoice.ts'
import { judgeWho, MARGIN, nameFor, NEEDED_SECONDS, print, RATE, watcher, welcomeFor } from '../web/src/embed/voiceMatch.ts'
import type { Pack, SiteForm } from '../web/src/journey.ts'
import { sitePack } from './sitePack.ts'

describe('whose name Sathi uses', () => {
  it('uses the recognised voice, never the account name when unsure', () => {
    expect(nameFor({ name: 'Suchata' }, 2, 'Sarthak')).toBe('Suchata')
    expect(nameFor('unsure', 1, 'Sarthak')).toBe('')
    expect(nameFor(null, 1, 'Sarthak')).toBe('Sarthak')
    expect(nameFor(null, 2, 'Sarthak')).toBe('')
    // No voice saved: the name typed in settings; with none typed, no name at all.
    expect(nameFor(null, 0, 'Sunny')).toBe('Sunny')
    expect(nameFor(null, 0, '')).toBe('')
    // A voice saved before names existed is the customer's.
    expect(nameFor({ name: '' }, 1, 'Sarthak')).toBe('Sarthak')
  })
  it('welcomes once, and says hello again only when the speaker changes', () => {
    expect(welcomeFor(null, 'Asha')).toBe('welcomeBack')
    expect(welcomeFor('Asha', 'Asha')).toBeNull()
    expect(welcomeFor('Asha', 'Ravi')).toBe('helloVoice')
  })
  it('names one of two saved voices only when it is clearly the closer one', () => {
    const asha = print([[1, 0, 0]], 'Asha')
    const ravi = print([[0.9, 0.44, 0]], 'Ravi')
    expect(judgeWho([1, 0.2, 0], [asha, ravi]).verdict).toBe('unsure')
    expect(judgeWho([1, 0, 0], [asha, print([[0, 1, 0]], 'Ravi')])).toMatchObject({ verdict: 'match', who: { name: 'Asha' } })
    expect(MARGIN).toBeGreaterThan(0)
  })
  it('judges the last few seconds of speech, so a second speaker is noticed', async () => {
    const asha = print([[1, 0]], 'Asha')
    const ravi = print([[0, 1]], 'Ravi')
    // The stand-in model: the share of loud samples that are Ravi's (louder) decides the voice.
    const check = watcher(async (speech) => {
      const ravis = speech.filter((v) => v > 0.4).length / speech.length
      return ravis > 0.5 ? [0, 1] : [1, 0]
    }, () => [asha, ravi])
    const clip = (seconds: number, level: number) => new Float32Array(seconds * RATE).fill(level)
    expect((await check(clip(1, 0.2))).result).toBe('wait')
    expect(await check(clip(NEEDED_SECONDS - 0.5, 0.2))).toMatchObject({ result: 'match', who: { name: 'Asha' } })
    expect(await check(clip(3, 0.8))).toMatchObject({ result: 'match', who: { name: 'Ravi' } })
  })
})

describe('when the server fails on the page', () => {
  it('forgives one failure, rests after several, then tries again', () => {
    let t = 0
    const voice = service(() => t)
    for (let i = 1; i < FAILURES; i++) voice.fail()
    expect(voice.up()).toBe(true)
    voice.fail()
    expect(voice.up()).toBe(false)
    t += REST_MS
    expect(voice.up()).toBe(true)
    voice.ok()
    voice.fail()
    expect(voice.up()).toBe(true)
  })
  it('knows a refused play needs a tap and is not a service failure', () => {
    expect(needsTap(Object.assign(new Error('x'), { name: 'NotAllowedError' }))).toBe(true)
    expect(needsTap(new Error('sathi tts 503'))).toBe(false)
  })
})

describe('the kept conversation', () => {
  const stubStorage = () => {
    const map = new Map<string, string>()
    vi.stubGlobal('localStorage', { get length() { return map.size }, key: (i: number) => [...map.keys()][i] ?? null, getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) })
    return map
  }
  afterEach(() => vi.unstubAllGlobals())
  const secret = (text: string) => /\b(?:otp|pin|password)\b/i.test(text)

  it('is still there on a later visit, after sign-out, until the customer deletes it', () => {
    const map = stubStorage()
    const a = history('C1', secret)
    for (let i = 0; i < MOST_LINES + 5; i++) a.add('me', `line ${i % 10}`)
    a.add('sathi', 'Hello')
    a.leave()
    a.add('me', 'said after signing out')
    expect(history('C1', secret).lines()).toHaveLength(MOST_LINES)
    expect(history('C1', secret).lines().at(-1)).toEqual(['sathi', 'Hello', expect.any(Number)])
    history('C1', secret).clear()
    expect(map.size).toBe(0)
  })
  it('never stores a secret or a code-like run of digits, and never shows another customer\'s', () => {
    const map = stubStorage()
    const a = history('C1', secret)
    for (const text of ['my otp is wrong', 'it is 4 8 1 5', '482913', '९८७६', 'the PIN']) a.add('me', text)
    a.add('sathi', 'Balance: ₹1,23,456')
    expect(a.lines()).toEqual([['sathi', 'Balance: ₹1,23,456', expect.any(Number)]])
    expect(history('C2', secret).lines()).toEqual([])
    expect([...map.keys()]).toEqual(['sathi-log-C1'])
  })
  it('stays in memory without a signed-in customer', () => {
    const map = stubStorage()
    history('', secret).add('me', 'hello')
    expect(map.size).toBe(0)
  })
})

// A loan application like the demo banks': the type decides the tenures.
function loanPack(): Pack {
  const pack = sitePack()
  const both = (en: string, hi: string) => ({ en, hi })
  pack.site!.pages.push({ id: 'loans', path: '#loans', title: both('Loans', 'लोन'), phrases: { en: ['loan', 'loans'], hi: ['लोन'] } }, { id: 'apply-loan', path: '#apply-loan', title: both('Apply for a loan', 'लोन आवेदन'), phrases: { en: ['new loan'], hi: ['नया लोन'] } })
  const form: SiteForm = {
    id: 'loan', page: 'apply-loan', label: both('Loan details', 'लोन का विवरण'), submit: '#al-next1', fields: [
      { selector: '#al-type', label: both('Loan type', 'लोन का प्रकार'), type: 'select', required: true, options: [['personal', 'Personal loan', 'पर्सनल लोन'], ['home', 'Home loan', 'होम लोन'], ['car', 'Car loan', 'कार लोन']].map(([value, en, hi]) => ({ value, label: both(en, hi) })) },
      { selector: '#al-amt', label: both('Amount', 'राशि'), type: 'number', required: true },
      { selector: '#al-ten', label: both('Tenure', 'अवधि'), type: 'select', required: true, options: ['12', '24', '60', '240'].map((m) => ({ value: m, label: both(`${m} months`, `${m} महीने`) })) },
    ],
  }
  pack.site!.forms = [...(pack.site!.forms ?? []), form]
  return pack
}
const box = (over: Partial<Box> = {}): Box => ({ value: '', tagName: 'INPUT', type: 'text', matches: () => false, getAttribute: () => null, dispatchEvent: () => true, ...over })
const select = (...values: string[]) => box({ tagName: 'SELECT', type: 'select-one', options: ['', ...values].map((value) => ({ value })) })
const world = (mode: 'do' | 'guide' = 'do', lang: 'en' | 'hi' = 'en') => {
  const pack = loanPack()
  const boxes: Record<string, Box> = { '#al-type': select('personal', 'home', 'car'), '#al-amt': box(), '#al-ten': select('12', '24', '60') }
  const flow = startForm(pack, pack.site!.forms!.at(-1)!, () => lang, (s) => boxes[s] ?? null, mode)
  return { pack, boxes, flow }
}
const says = (turn: Turn) => turn.steps.map((s) => s.say).join(' | ')

describe('choosing in a form by voice', () => {
  it('takes one distinctive word, in English or Hindi', () => {
    for (const [said, value] of [['personal', 'personal'], ['I want a home one', 'home'], ['कार', 'car'], ['पर्सनल', 'personal']]) {
      const w = world()
      w.flow.begin()
      w.flow.hear(said)
      expect(w.boxes['#al-type'].value, said).toBe(value)
    }
    const unsure = world()
    unsure.flow.begin()
    unsure.flow.hear('loan')
    expect(unsure.boxes['#al-type'].value).toBe('')
  })
  it('offers only the tenures the page offers, and takes years as months', () => {
    const w = world()
    w.flow.begin()
    w.flow.hear('personal')
    const asked = w.flow.hear('5 lakh')
    // Said in years, not months, and only what the page offers.
    expect(says(asked)).toContain('5 years')
    expect(says(asked)).not.toContain('20 years')
    w.flow.hear('5 years')
    expect(w.boxes['#al-ten'].value).toBe('60')
  })
})

describe('moving with the customer', () => {
  it('goes to the next box when they choose by hand, and never undoes their choice', () => {
    const w = world()
    w.flow.begin()
    w.boxes['#al-type'].value = 'home'
    expect(says(w.flow.touched('#al-type')!)).toContain('tell me the amount')
    expect(w.flow.touched('#al-ten')).toBeNull()
    w.flow.cancel()
    expect(w.boxes['#al-type'].value).toBe('home')
  })
  it('does not ask again for a required choice already made', () => {
    const w = world()
    w.boxes['#al-type'].value = 'car'
    expect(says(w.flow.begin())).toContain('The loan type is already Car loan')
  })
  it('asks again for a box the page emptied after it was answered', () => {
    const w = world()
    w.flow.begin()
    w.flow.hear('personal')
    w.flow.hear('50000')
    w.boxes['#al-amt'].value = ''
    expect(says(w.flow.hear('12 months'))).toContain('tell me the amount')
  })
  it('guide mode writes nothing: it names each box, follows the customer and lights the button for them', () => {
    const w = world('guide')
    expect(says(w.flow.begin())).toContain('Choose it on the screen')
    expect(says(w.flow.hear('what is this'))).toContain('say "fill it for me"')
    expect(w.boxes['#al-type'].value).toBe('')
    for (const [id, value] of [['#al-type', 'personal'], ['#al-amt', '5000']]) (w.boxes[id].value = value), w.flow.touched(id)
    w.boxes['#al-ten'].value = '12'
    const end = w.flow.touched('#al-ten')!
    expect(end.end).toBe('finished')
    expect(end.steps.at(-1)).toMatchObject({ light: '#al-next1', mine: true })
  })
  it('picks a drop-down choice the customer names, even while guiding or before being asked', () => {
    const guided = world('guide')
    guided.flow.begin()
    guided.flow.hear('personal')
    expect(guided.boxes['#al-type'].value).toBe('personal')
    const named = world('do')
    expect(named.flow.pick('personal')).not.toBeNull()
    expect(named.boxes['#al-type'].value).toBe('personal')
    expect(world('do').flow.pick('something else entirely')).toBeNull()
  })
  it('switches from guiding to filling when asked', () => {
    const w = world('guide')
    w.flow.begin()
    w.flow.hear('fill it for me')
    expect(w.flow.mode()).toBe('do')
    w.flow.hear('home loan')
    expect(w.boxes['#al-type'].value).toBe('home')
  })
})

describe('offering a form', () => {
  const pack = loanPack()
  it('finds the application behind a page', () => {
    expect(formFor(pack, 'loans')?.id).toBe('loan')
    expect(formFor(pack, 'apply-loan')?.id).toBe('loan')
    expect(formFor(pack, 'home')).toBeUndefined()
  })
  it('reads the answer in English, Hindi and Hinglish; a bare yes is neither', () => {
    for (const said of ['guide me', 'रास्ता दिखाओ', 'mujhe batate jao', 'I will fill it myself']) expect(offerAnswer(pack, said), said).toBe('guide')
    for (const said of ['fill it for me', 'you fill it', 'आप भर दो', 'bhar do', 'aap hi bhar dijiye']) expect(offerAnswer(pack, said), said).toBe('do')
    expect(offerAnswer(pack, 'no')).toBe('no')
    expect(offerAnswer(pack, 'yes')).toBe('yes')
    expect(offerAnswer(pack, 'what is my balance')).toBeNull()
    expect(offerAnswer(pack, 'no first show my balance')).toBeNull()
    expect(offerAnswer(pack, 'how do i fill this')).toBe('guide')
  })
  it('"fill my form" on the loans page, or the model saying doit there, starts filling the application', () => {
    for (const reply of [siteAsk(pack, 'en', 'fill my form', '1', 'loans'), intentReply(pack, 'en', 'doit', '1', 'loans')]) expect(reply).toMatchObject({ kind: 'form', mode: 'do', form: { id: 'loan' } })
  })
  it('"fill the loan form" from another page means the loan application', () => {
    expect(siteAsk(pack, 'en', 'fill the loan form for me', '1', 'home')).toMatchObject({ kind: 'form', mode: 'do', form: { id: 'loan' } })
  })
  it('sends only a whole common sentence past the model', () => {
    for (const said of ['balance dikhao', 'what is my balance', 'मेरा बैलेंस बताओ', 'i want a loan', 'mujhe loan chahiye', 'bill bharna hai', 'show my transactions', 'mere cards dikhao']) expect(isPlainAsk(pack, said), said).toBe(true)
    for (const said of ['why is my balance lower than yesterday', 'i want a loan but I am worried about the interest']) expect(isPlainAsk(pack, said), said).toBe(false)
  })
})

// An "on…" property handler that returns false cancels the event: `onkeydown = (e) => e.key === 'Enter' && go()` blocks all typing.
describe('typing is never blocked', () => {
  it('has no key or input handler written as a bare expression', () => {
    const files = readdirSync(new URL('../web/src/embed/', import.meta.url)).filter((f) => f.endsWith('.ts'))
    for (const file of files) expect(readFileSync(new URL(`../web/src/embed/${file}`, import.meta.url), 'utf8'), file).not.toMatch(/\.on(?:key\w+|beforeinput|pointerdown|touchstart|touchend|mousedown)\s*=\s*(?:\([^)]*\)|\w+)\s*=>(?!\s*\{)/)
  })
})
