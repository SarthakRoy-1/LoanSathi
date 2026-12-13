// The conversation, kept in this browser under the customer's own key, so it is still there after signing out and on later visits
// (owner's decision, 2026-12-13). It is shown only to that customer, and they can delete it. Lines that name a password, OTP or
// PIN, or carry a run of digits that could be one, are shown but never stored. With no signed-in customer it stays in memory only.
// The time is missing only on lines kept before times were recorded.
export type Line = ['me' | 'sathi', string, number?]
export const MOST_LINES = 60
const PREFIX = 'sathi-log-'
// Four or more digits in a row, also spaced or dashed apart. Amounts written with commas (₹1,23,456) are not caught.
const CODE_LIKE = /(?:\p{Nd}[\s.-]?){3,}\p{Nd}/u

export const mayStore = (text: string, secret: (text: string) => boolean) => !CODE_LIKE.test(text) && !secret(text)

export function history(who: string, secret: (text: string) => boolean) {
  const key = PREFIX + who
  let lines: Line[] = []
  try {
    const saved = JSON.parse((who && localStorage.getItem(key)) || '[]') as Line[]
    if (Array.isArray(saved)) lines = saved.filter((l) => Array.isArray(l) && (l[0] === 'me' || l[0] === 'sathi') && typeof l[1] === 'string').slice(-MOST_LINES)
  } catch { /* nothing readable was kept */ }
  let signedOut = false
  return {
    lines: () => [...lines],
    add(from: Line[0], text: string) {
      if (!mayStore(text, secret)) return
      lines = [...lines, [from, text, Date.now()] as Line].slice(-MOST_LINES)
      try { if (who && !signedOut) localStorage.setItem(key, JSON.stringify(lines)) } catch { /* kept until the page closes */ }
    },
    /** Signed out: off the screen, and nothing said afterwards joins that customer's chat. What was kept stays for their next visit. */
    leave() {
      lines = []
      signedOut = true
    },
    /** Deleted by the customer. */
    clear() {
      lines = []
      try { if (who) localStorage.removeItem(key) } catch { /* nothing was kept */ }
    },
  }
}
