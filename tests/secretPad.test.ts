import { describe, expect, it } from 'vitest'
import { SECRET_PADS, secretPadShowing } from '../web/src/embed/page.ts'

const page = (shown: number) => ({ querySelectorAll: () => [{ getClientRects: () => ({ length: shown }) }] }) as unknown as Document

describe('on-screen PIN pads', () => {
  it('counts a pad only while it is on screen', () => {
    expect(secretPadShowing(page(1))).toBe(true)
    expect(secretPadShowing(page(0))).toBe(false)
  })
  it('knows the demo banks’ pads', () => {
    expect(SECRET_PADS).toContain('.pin-dots')
    expect(SECRET_PADS).toContain('.mp-pad')
  })
})
