import { describe, expect, it } from 'vitest'
import { judge, print, RATE, voiced, watcher } from '../web/src/embed/voiceMatch.ts'

const talk = (seconds: number) => Float32Array.from({ length: RATE * seconds }, (_, i) => 0.2 * Math.sin(i / 5))
const asha = print([[1, 0, 0], [0.9, 0.1, 0]])

describe('voice recognition decisions', () => {
  it('matches, doubts or rejects by closeness to any saved voice', () => {
    expect(judge([2, 0.1, 0], [asha])).toBe('match')
    expect(judge([0.4, 1, 0], [asha])).toBe('unsure')
    expect(judge([0, 0, 1], [asha])).toBe('mismatch')
    expect(judge([0, 0, 1], [asha, print([[0, 0, 1]])])).toBe('match')
  })
  it('drops silence', () => {
    expect(voiced(new Float32Array(RATE)).length).toBe(0)
    expect(voiced(talk(1)).length).toBeGreaterThan(RATE * 0.9)
  })
  it('waits for enough speech and challenges only after two clear mismatches in a row', async () => {
    let heard = [0, 0, 1]
    const check = watcher(async () => heard, () => [asha])
    expect(await check(talk(1))).toBe('wait')
    expect(await check(talk(3))).toBe('unsure')
    heard = [1, 0, 0]
    expect(await check(talk(4))).toBe('match')
    heard = [0, 0, 1]
    expect(await check(talk(4))).toBe('unsure')
    expect(await check(talk(4))).toBe('challenge')
  })
})
