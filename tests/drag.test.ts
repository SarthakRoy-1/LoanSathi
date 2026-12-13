import { describe, expect, it } from 'vitest'
import { SIZE, cardAnchor, docked, keepOnScreen, resist } from '../web/src/embed/drag.ts'

describe('dragging the Sathi button', () => {
  it('keeps the whole button on the screen', () => {
    expect(keepOnScreen({ x: -50, y: -50 }, 400, 800)).toEqual({ x: 8, y: 8 })
    expect(keepOnScreen({ x: 999, y: 999 }, 400, 800)).toEqual({ x: 400 - SIZE - 8, y: 800 - SIZE - 8 })
    expect(keepOnScreen({ x: 100, y: 200 }, 400, 800)).toEqual({ x: 100, y: 200 })
  })

  it('rests on the nearer side, never in the middle', () => {
    expect(docked({ x: 100, y: 200 }, 400, 800)).toEqual({ x: 8, y: 200 })
    expect(docked({ x: 200, y: 200 }, 400, 800)).toEqual({ x: 400 - SIZE - 8, y: 200 })
    expect(docked({ x: 700, y: 999 }, 1400, 800)).toEqual({ x: 1400 - SIZE - 8, y: 800 - SIZE - 8 })
  })

  it('gives a little past an edge, but never leaves the screen', () => {
    expect(resist({ x: 100, y: 200 }, 400, 800)).toEqual({ x: 100, y: 200 })
    expect(resist({ x: -4, y: 200 }, 400, 800)).toEqual({ x: 5, y: 200 })
    expect(resist({ x: -999, y: 999 }, 400, 800)).toEqual({ x: 0, y: 800 - SIZE })
  })

  it('does not break on a screen smaller than the button', () => {
    const p = keepOnScreen({ x: 50, y: 50 }, 40, 40)
    expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true)
  })

  it('puts the card above a button in the lower half and below one in the upper half', () => {
    const low = cardAnchor({ x: 300, y: 700 }, 400, 800)
    expect(low.above).toBe(true)
    expect(low.edge).toBe(800 - 700 + 8)
    const high = cardAnchor({ x: 20, y: 40 }, 400, 800)
    expect(high.above).toBe(false)
    expect(high.edge).toBe(40 + SIZE + 8)
  })

  it('keeps the card inside the screen and gives it room', () => {
    for (const x of [8, 150, 324]) {
      const card = cardAnchor({ x, y: 300 }, 400, 800)
      expect(card.left).toBeGreaterThanOrEqual(16)
      expect(card.left + card.width).toBeLessThanOrEqual(400 - 16)
      expect(card.room).toBeGreaterThanOrEqual(120)
    }
  })
})
