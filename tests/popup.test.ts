import { describe, expect, it } from 'vitest'
import { outcomeOf } from '../web/src/embed/popup.ts'

const node = (parts: { marked?: string; tick?: string; style?: string }) => ({
  closest: (selector: string) =>
    selector === '[data-sathi-done]' ? (parts.marked ? { getAttribute: () => parts.marked } : null)
      : selector === '[role=dialog]' ? { querySelector: () => (parts.tick === undefined ? null : { className: parts.tick }) }
        : { querySelector: () => (parts.style ? { getAttribute: () => parts.style } : null) },
}) as unknown as Element

describe('how a job ended', () => {
  it('reads success, waiting and failure from the bank’s own marks', () => {
    expect(outcomeOf(node({ tick: 'tick ' }))).toBe('did')
    expect(outcomeOf(node({ tick: 'tick wait' }))).toBe('waiting')
    expect(outcomeOf(node({ tick: 'tick bad' }))).toBe('failed')
    expect(outcomeOf(node({ style: 'background:var(--neg)' }))).toBe('failed')
    expect(outcomeOf(node({ marked: 'failed' }))).toBe('failed')
  })
})
