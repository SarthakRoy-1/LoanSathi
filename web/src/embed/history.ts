// The conversation, kept for this tab until the customer signs out: in sessionStorage under the customer's own key, so closing the
// card or loading another page does not lose it. Lines that name a password, OTP or PIN, or carry a run of digits that could be
// one, are shown but never stored. With no signed-in customer it stays in memory only.
export type Line = ['me' | 'sathi', string]
export const MOST_LINES = 60
const PREFIX = 'sathi-log-'
// Four or more digits in a row, also spaced or dashed apart. Amounts written with commas (₹1,23,456) are not caught.
const CODE_LIKE = /(?:\p{Nd}[\s.-]?){3,}\p{Nd}/u

export const mayStore = (text: string, secret: (text: string) => boolean) => !CODE_LIKE.test(text) && !secret(text)

export function history(who: string, secret: (text: string) => boolean) {
  const key = PREFIX + who
  let lines: Line[] = []
  /** Removes every kept conversation except `keep`: another customer's never stays behind. */
  const sweep = (keep: string) => {
    try {
      for (let i = sessionStorage.length - 1; i >= 0; i--) {
        const found = sessionStorage.key(i)
        if (found?.startsWith(PREFIX) && found !== keep) sessionStorage.removeItem(found)
      }
    } catch { /* storage blocked: nothing was kept */ }
  }
  sweep(who ? key : '')
  try {
    const saved = JSON.parse((who && sessionStorage.getItem(key)) || '[]') as Line[]
    if (Array.isArray(saved)) lines = saved.filter((l) => Array.isArray(l) && (l[0] === 'me' || l[0] === 'sathi') && typeof l[1] === 'string').slice(-MOST_LINES)
  } catch { /* nothing readable was kept */ }
  return {
    lines: () => [...lines],
    add(from: Line[0], text: string) {
      if (!mayStore(text, secret)) return
      lines = [...lines, [from, text] as Line].slice(-MOST_LINES)
      try { if (who) sessionStorage.setItem(key, JSON.stringify(lines)) } catch { /* kept until the page closes */ }
    },
    /** Signed out: forget it all. */
    clear() {
      lines = []
      sweep('')
    },
  }
}
