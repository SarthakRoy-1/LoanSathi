import { describe, expect, it } from 'vitest'
import { smallTalk } from '../web/src/embed/siteVoice.ts'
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
