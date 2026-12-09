import { describe, expect, it } from 'vitest'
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
