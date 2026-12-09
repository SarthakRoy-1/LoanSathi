import { describe, expect, it } from 'vitest'
import { VOICED } from '../web/src/embed/cloud.ts'
import { phraseLang, PHRASES } from '../web/src/embed/phrases.ts'

describe('voice enrolment phrases', () => {
  it('cover every language Sarvam speaks, five each', () => {
    expect(Object.keys(PHRASES).sort()).toEqual([...VOICED].sort())
    for (const list of Object.values(PHRASES)) expect(new Set(list).size).toBe(5)
  })
  it('follow the device language, else English', () => {
    expect(phraseLang(['bn-IN', 'en-IN'])).toBe('bn')
    expect(phraseLang(['or-IN'])).toBe('od')
    expect(phraseLang(['ur-IN', 'hi'])).toBe('hi')
    expect(phraseLang(['fr-FR'])).toBe('en')
  })
})
