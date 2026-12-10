// What Sathi may do to a bank's page: go to one of the pack's pages, read the text of one element, and find one element to light up.
// There is no click and no typing anywhere in this folder; tests/embed.test.ts keeps it that way.
import { isSiteSelector } from '../journey.ts'

/** A page of the bank's site: a path, a "#hash" on whatever page is open, or both ("/#bills"). */
export interface Target { path?: string; hash?: string }

/** Where a pack's page address leads, or null if it could leave the bank's own site. */
export function resolvePath(path: string, origin: string): Target | null {
  if (path.startsWith('#')) return /^#[\w\-/]*$/.test(path) ? { hash: path } : null
  if (!path.startsWith('/') || path.startsWith('//')) return null
  try {
    const url = new URL(path, origin)
    return url.origin === origin ? { path: url.pathname, ...(url.hash ? { hash: url.hash } : {}) } : null
  } catch {
    return null
  }
}

const isHere = (target: Target) => (target.path === undefined || location.pathname === target.path) && (target.hash === undefined || location.hash === target.hash)

/** The id of the pack's page the bank's site is showing now, or undefined. */
export const currentPage = (pages: { id: string; path: string }[]) =>
  pages.find((page) => { const target = resolvePath(page.path, location.origin); return target && isHere(target) })?.id

/**
 * Goes to a page of the bank's own site. Another hash changes the address in place; another path loads that page,
 * after `beforeLeaving` has run, because this script starts again over there.
 */
export function openPage(path: string, beforeLeaving: () => void): 'here' | 'moved' | 'leaving' | 'refused' {
  const target = resolvePath(path, location.origin)
  if (!target) return 'refused'
  if (isHere(target)) return 'here'
  if (target.path !== undefined && location.pathname !== target.path) {
    beforeLeaving()
    location.assign(target.path + (target.hash ?? ''))
    return 'leaving'
  }
  location.hash = target.hash!
  return 'moved'
}

/** The element a pack's "#id" names, once it is showing. Waits briefly for a page that is still being drawn. */
export async function waitFor(selector: string, ms = 2000): Promise<HTMLElement | null> {
  if (!isSiteSelector(selector)) return null
  for (let waited = 0; waited <= ms; waited += 100) {
    const node = document.getElementById(selector.slice(1))
    if (node && node.getClientRects().length) return node
    await new Promise((done) => setTimeout(done, 100))
  }
  return null
}

/** What a person would read on the page for this element: its text, tidied and kept short. */
export const readText = (node: HTMLElement) => (node.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 200)

/** Boxes where the customer types a secret, which Sathi must never listen over. */
export function isSecretBox(node: EventTarget | null, protect: string[] = []): boolean {
  return node instanceof Element && (node.matches('input[type=password], input[autocomplete=one-time-code]') || protect.some((selector) => node.matches(selector)))
}

/** A PIN keypad drawn with buttons: no box ever gets the cursor, so it is found by what is on screen. A bank may mark its own with data-sathi-secret. */
export const SECRET_PADS = '[data-sathi-secret], .pin-dots, .mp-pad, [role=group][aria-label*="PIN" i], [role=group][aria-label*="keypad" i], [role=group][aria-label*="कीपैड"]'
export const secretPadShowing = (page: Pick<Document, 'querySelectorAll'> = document): boolean => [...page.querySelectorAll(SECRET_PADS)].some((node) => node.getClientRects().length > 0)

const KEY = 'sathi.after'
/** Remembers the one thing to do after a page load. It holds a page or figure name, never what the person said. */
export function remember(key: string) {
  try { sessionStorage.setItem(KEY, key) } catch { /* shortcut: with storage blocked the answer is not carried over to the next page */ }
}
export function recall(): string | null {
  try {
    const key = sessionStorage.getItem(KEY)
    sessionStorage.removeItem(KEY)
    return key
  } catch {
    return null
  }
}
