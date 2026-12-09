import { describe, expect, it } from 'vitest'
import { VOICED } from '../web/src/embed/cloud.ts'
import { phraseLang, PHRASES } from '../web/src/embed/phrases.ts'

describe('voice enrolment phrases', () => {
  it('cover every language Sarvam speaks, five each', () => {
    expect(Object.keys(PHRASES).sort()).toEqual([...VOICED].sort())
    for (const list of Object.values(PHRASES)) expect(new Set(list).size).toBe(5)
  })
  it('ask for the name in the first sentence only, and are long enough to give a few seconds of speech', () => {
    for (const [code, list] of Object.entries(PHRASES)) {
      expect(list[0], code).toContain('{name}')
      expect(list.slice(1).some((s) => s.includes('{name}')), code).toBe(false)
      for (const s of list) expect(s.replace('{name}', 'Asha').length, `${code}: ${s}`).toBeGreaterThanOrEqual(40)
    }
  })
  it('follow the device language, else English', () => {
    expect(phraseLang(['bn-IN', 'en-IN'])).toBe('bn')
    expect(phraseLang(['or-IN'])).toBe('od')
    expect(phraseLang(['ur-IN', 'hi'])).toBe('hi')
    expect(phraseLang(['fr-FR'])).toBe('en')
  })
})
