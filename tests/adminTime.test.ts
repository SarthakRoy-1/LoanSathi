import { describe, expect, it } from 'vitest'
import { ago, clock } from '../web/src/adminTime.ts'

describe('admin times', () => {
  const now = 1_700_000_000_000
  it('reads relative times plainly', () => {
    expect(ago(now - 10_000, now)).toBe('just now')
    expect(ago(now - 5 * 60_000, now)).toBe('5 min ago')
    expect(ago(now - 3 * 3_600_000, now)).toBe('3 h ago')
    expect(ago(now - 86_400_000, now)).toBe('1 day ago')
    expect(ago(now - 5 * 86_400_000, now)).toBe('5 days ago')
    expect(ago(now + 5000, now)).toBe('just now')
  })
  it('counts down without going negative', () => {
    expect(clock(598_000)).toBe('9:58')
    expect(clock(600_000)).toBe('10:00')
    expect(clock(-5)).toBe('0:00')
  })
})
