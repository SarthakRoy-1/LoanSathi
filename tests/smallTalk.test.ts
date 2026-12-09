import { describe, expect, it } from 'vitest'
import { helperAsk } from '../web/src/embed/helpers.ts'
import { asksRepeat, helplineLine, siteAsk, smallTalk } from '../web/src/embed/siteVoice.ts'
import { sitePack } from './sitePack.ts'
import { greeting, GREETINGS, sectionLine } from '../web/src/embed/strings.ts'

describe('small talk', () => {
  it('is recognised only when it is the whole sentence', () => {
    expect(smallTalk('Hello Sathi!')).toBe('hello')
    expect(smallTalk('how are you?')).toBe('how')
    expect(smallTalk('धन्यवाद')).toBe('thanks')
    expect(smallTalk("I'm a bit confused")).toBe('worried')
    expect(smallTalk('thanks, now open my cards')).toBeNull()
    expect(smallTalk('hello what is my balance')).toBeNull()
  })
  it('describes a menu heading, or just names it', () => {
    expect(sectionLine('Cards', 'en')).toContain('your cards')
    expect(sectionLine('Nominees', 'en')).toBe('This is Nominees.')
  })
})

describe('opening greetings', () => {
  it('change from one opening to the next and carry the time of day', () => {
    const all = GREETINGS.map((_, i) => greeting(i, 9, 'en'))
    expect(new Set(all).size).toBe(GREETINGS.length)
    expect(all.every((line) => line.includes('{name}'))).toBe(true)
    expect(greeting(GREETINGS.length - 1, 20, 'en')).toContain('Good evening')
  })
})

describe('asking to hear it again', () => {
  it.each(['Can you please repeat', 'repeat that', 'Could you say that again?', 'say again', 'once more please', 'pardon', 'Sorry, what did you say?', 'phir se bolo', 'dobara boliye', 'ek baar phir se bolo', 'दोबारा', 'फिर से बोलिए', 'कृपया फिर से बताइए'])('%s', (said) => {
    expect(asksRepeat(said)).toBe(true)
  })
  it.each(['repeat my card number', 'open cards again', 'what is my balance', 'फिर से कार्ड खोलो', 'hello'])('is not %s', (said) => {
    expect(asksRepeat(said)).toBe(false)
  })
  it('is a reply of its own on a bank site', () => {
    expect(siteAsk(sitePack(), 'en', 'can you please repeat', '1800')).toEqual({ kind: 'repeat' })
  })
})

describe('helpline line', () => {
  it('joins a label and a number, but not after a sentence', () => {
    expect(helplineLine('Helpline', '1800 123')).toBe('Helpline: 1800 123')
    expect(helplineLine('This is a prototype bank. Its helpline is not a real number.', 'Prototype helpline: not a real number.')).toBe('Prototype helpline: not a real number.')
  })
})

describe('small helpers', () => {
  const cases: [string, object][] = [
    ['speak slowly', { kind: 'repeat', slow: true }], ['Please speak a bit slower', { kind: 'repeat', slow: true }], ['dheere bolo', { kind: 'repeat', slow: true }], ['thoda dheere boliye please', { kind: 'repeat', slow: true }], ['धीरे बोलिए', { kind: 'repeat', slow: true }], ['ज़रा धीरे बोलो', { kind: 'repeat', slow: true }],
    ['I did not understand', { kind: 'repeat', slow: true }], ["I don't understand", { kind: 'repeat', slow: true }], ['samajh nahi aaya', { kind: 'repeat', slow: true }], ['समझ नहीं आया', { kind: 'repeat', slow: true }], ['आसान भाषा में', { kind: 'repeat', slow: true }],
    ['stop', { kind: 'stop' }], ['be quiet', { kind: 'stop' }], ['chup', { kind: 'stop' }], ['bas karo', { kind: 'stop' }], ['बस', { kind: 'stop' }], ['रुको', { kind: 'stop' }], ['please stop talking', { kind: 'stop' }],
    ['wait', { kind: 'wait' }], ['one minute', { kind: 'wait' }], ['hold on a second', { kind: 'wait' }], ['ek minute', { kind: 'wait' }], ['एक मिनट', { kind: 'wait' }], ['ज़रा रुकिए', { kind: 'wait' }],
    ['go back', { kind: 'back' }], ['back', { kind: 'back' }], ['peeche jao', { kind: 'back' }], ['वापस', { kind: 'back' }], ['पीछे जाओ', { kind: 'back' }],
    ['start again', { kind: 'restart' }], ['restart', { kind: 'restart' }], ['shuru se', { kind: 'restart' }], ['शुरू से करो', { kind: 'restart' }],
    ['louder please', { kind: 'louder' }], ['I cannot hear you', { kind: 'louder' }], ['awaz badhao', { kind: 'louder' }], ['आवाज़ बढ़ाओ', { kind: 'louder' }], ['सुनाई नहीं दे रहा', { kind: 'louder' }],
    ['speak in Hindi', { kind: 'lang', code: 'hi' }], ['hindi mein bolo', { kind: 'lang', code: 'hi' }], ['हिंदी में बोलिए', { kind: 'lang', code: 'hi' }], ['speak in English', { kind: 'lang', code: 'en' }], ['english me baat karo', { kind: 'lang', code: 'en' }], ['अंग्रेज़ी में बोलो', { kind: 'lang', code: 'en' }],
  ]
  it.each(cases)('%s', (said, want) => {
    expect(helperAsk(said)).toEqual(want)
  })
  it.each(['stop my card', 'go back to cards', 'open cards', 'what is my balance', 'wait for the OTP to come', 'back account details', 'hello', 'बस कार्ड खोलो', 'मुझे कार्ड दिखाओ'])('is not %s', (said) => {
    expect(helperAsk(said)).toBeNull()
  })
  it('is a reply of its own on a bank site, and "help" lists what Sathi does', () => {
    const pack = sitePack()
    expect(siteAsk(pack, 'en', 'please speak slowly', '1800')).toEqual({ kind: 'repeat', slow: true })
    expect(siteAsk(pack, 'en', 'go back', '1800')).toEqual({ kind: 'back' })
    expect(siteAsk(pack, 'en', 'stop', '1800')).toEqual({ kind: 'stop' })
    expect(siteAsk(pack, 'hi', 'madad', '1800')).toMatchObject({ kind: 'say' })
    expect(siteAsk(pack, 'en', 'help', '1800')).toEqual(siteAsk(pack, 'en', 'what can you do', '1800'))
  })
  it('knows a plain "ok" is small talk', () => {
    expect(smallTalk('theek hai')).toBe('ok')
    expect(smallTalk('okay')).toBe('ok')
  })
})
