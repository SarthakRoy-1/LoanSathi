// What a bank shows after the customer presses something: a pop-up with the next step, or the result of the job. Sathi only reads and points.
import { current } from './fill.ts'
import { isSecretBox, readText } from './page.ts'

const visible = (node: Element) => node.getClientRects().length > 0

/** What a bank shows when a job ends: its result box or its pop-up message. A bank may mark its own with data-sathi-done ("done", "waiting", "failed"). */
export const OUTCOMES = '[data-sathi-done], [role=dialog] .success h3, #toasts .toast .b, .toast[role=status]'
export function outcomeOf(node: Element): 'did' | 'waiting' | 'failed' {
  const marked = node.closest('[data-sathi-done]')?.getAttribute('data-sathi-done')
  if (marked === 'waiting' || marked === 'failed') return marked === 'failed' ? 'failed' : 'waiting'
  const tick = node.closest('[role=dialog]')?.querySelector('.tick')
  const look = `${tick?.className ?? ''} ${node.closest('.toast')?.querySelector('[style]')?.getAttribute('style') ?? ''}`
  return /\bbad\b|--neg/.test(look) ? 'failed' : /\bwait\b/.test(look) ? 'waiting' : 'did'
}
export const outcomes = (): Element[] => [...document.querySelectorAll(OUTCOMES)].filter(visible)

/** In a pop-up the bank opened: the box still waiting for an answer, else the button that goes on. Never a close button, never a secret box. */
export function dialogNext(protect: string[] = []): { box: HTMLElement } | { button: HTMLElement; text: string } | null {
  const dialog = [...document.querySelectorAll<HTMLElement>('[role=dialog], dialog[open]')].filter(visible).pop()
  if (!dialog || dialog.querySelector('.success, [data-sathi-done]')) return null
  const box = [...dialog.querySelectorAll<HTMLInputElement>('select, textarea, input:not([type=hidden]):not([type=checkbox]):not([type=radio])')]
    .find((b) => visible(b) && !current(b) && !isSecretBox(b, protect))
  if (box) return { box }
  const button = [...dialog.querySelectorAll<HTMLElement>('button, [type=submit]')]
    .filter((b) => visible(b) && !/close|बंद/i.test(`${b.getAttribute('aria-label') ?? ''} ${b.dataset.act ?? ''}`) && (b.textContent ?? '').trim()).pop()
  return button ? { button, text: readText(button) } : null
}
