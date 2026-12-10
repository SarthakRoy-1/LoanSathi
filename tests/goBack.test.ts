import { describe, expect, it } from 'vitest'
import { wantsEdit } from '../web/src/embed/forms.ts'

describe('asking to go back', () => {
  it.each(['go back', 'previous', 'change the amount', 'amount badlo', 'पीछे जाओ', 'back to the purpose', 'that is wrong, change tenure'])('"%s" is a correction, not an answer', (said) => {
    expect(wantsEdit(said)).toBe(true)
  })
  it.each(['Sharma Traders', '42 Park Street', 'two lakh', 'new car', 'Ravi Kumar'])('"%s" is an answer', (said) => {
    expect(wantsEdit(said)).toBe(false)
  })
})
