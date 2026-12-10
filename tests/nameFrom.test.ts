import { describe, expect, it } from 'vitest'
import { nameFrom } from '../web/src/embed/helpers.ts'

describe('answer to "what should I call you?"', () => {
  it.each([['Sarthak', 'Sarthak'], ['call me Suchata please', 'Suchata'], ['call me Suchata', 'Suchata'], ['mera naam Ravi hai', 'Ravi'], ['मुझे रवि बुलाइए', 'रवि'], ['skip', ''], ['नहीं', ''], ['yes', null], ['how much money is in my account', null], ['4821', null]])('%s', (said, name) => {
    expect(nameFrom(said)).toBe(name)
  })
})
