// Times for the admin site: "5 min ago" for reading, the exact time for the tooltip. Plain English, no library.

/** "just now", "5 min ago", "3 h ago", "2 days ago"; after a month, the date. */
export function ago(at: number, now: number = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - at) / 1000))
  if (seconds < 45) return 'just now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.round(hours / 24)
  if (days < 31) return `${days} ${days === 1 ? 'day' : 'days'} ago`
  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

/** "9:58" for a countdown; never negative. */
export const clock = (ms: number): string => {
  const total = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

/** A <time> element: relative text, exact time on hover and for screen readers. */
export function timeEl(at: number): HTMLTimeElement {
  const node = document.createElement('time')
  node.dateTime = new Date(at).toISOString()
  node.title = new Date(at).toLocaleString()
  node.textContent = ago(at)
  return node
}
