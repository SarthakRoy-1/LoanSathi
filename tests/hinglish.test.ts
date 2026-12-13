import { describe, expect, it } from 'vitest'
import { hinglish } from '../web/src/embed/hinglish.ts'

describe('Hindi the way it is spoken', () => {
  it('swaps in the English words people use', () => {
    expect(hinglish('लोन का प्रकार बताइए।')).toBe('लोन का type बताइए।')
    expect(hinglish('राशि और अवधि जाँच लीजिए, या रद्द कहिए।')).toBe('amount और tenure check कर लीजिए, या cancel कहिए।')
    expect(hinglish('यह खाना ज़रूरी है')).toBe('यह box ज़रूरी है')
  })
  it('leaves words that only look alike', () => {
    for (const said of ['आपका स्वागत है, आया करो।', 'खाना और किराना', 'शेषनाग']) expect(hinglish(said)).toBe(said)
  })
})
