import { describe, expect, it } from 'vitest'
import { smallTalk } from '../web/src/embed/siteVoice.ts'
import { sectionLine } from '../web/src/embed/strings.ts'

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
