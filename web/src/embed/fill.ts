// The ONE place Sathi writes to a bank's page: it puts a spoken answer into a form box, the way typing would, and tells the page
// ("input" and "change" events) so the page's own code sees it. It never clicks, presses or submits anything, and it refuses on
// its own, whatever the pack says, any box that holds a secret: password, one-time code, card number, file, tick, hidden or locked boxes,
// and every box the pack lists under `protect`. tests/embed.test.ts keeps all writes in this file.

/** What a form box needs to be: an input, textarea or select, or anything shaped like one. */
export interface Box {
  value: string
  tagName: string
  type?: string
  readOnly?: boolean
  disabled?: boolean
  matches(selector: string): boolean
  getAttribute(name: string): string | null
  dispatchEvent(event: Event): boolean
  /** A select's own choices. */
  options?: ArrayLike<{ value: string }>
  closest?(selector: string): unknown
}

const NEVER_TYPES = new Set(['password', 'file', 'checkbox', 'radio', 'hidden', 'submit', 'button', 'reset', 'image', 'range', 'color'])
const NEVER_AUTOCOMPLETE = /^(?:one-time-code|current-password|new-password|cc-)/i

/** True for a box Sathi must not write to. */
export function refuses(box: Box, protect: string[] = []): boolean {
  const type = (box.type ?? '').toLowerCase()
  return !['INPUT', 'TEXTAREA', 'SELECT'].includes(box.tagName.toUpperCase())
    || NEVER_TYPES.has(type)
    || Boolean(box.readOnly || box.disabled)
    || NEVER_AUTOCOMPLETE.test(box.getAttribute('autocomplete') ?? '')
    || protect.some((selector) => box.matches(selector))
}

/** What the box holds now, so cancelling can put it back. */
export const current = (box: Box) => box.value

let busy = false
/** True while Sathi itself is writing, so the "change" it causes is not taken for the customer's own. */
export const writing = () => busy

/** Types the answer into the box. Returns false, and touches nothing, when the box is one Sathi must not write to. */
export function put(box: Box, answer: string, protect: string[] = []): boolean {
  if (refuses(box, protect)) return false
  // The page's own setter, so a framework that watches the box (React and others) notices the change.
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(box), 'value')?.set
  if (setter) setter.call(box, answer)
  else box.value = answer
  busy = true
  box.dispatchEvent(new Event('input', { bubbles: true }))
  box.dispatchEvent(new Event('change', { bubbles: true }))
  busy = false
  return true
}
