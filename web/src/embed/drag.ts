// Lets a visitor drag Sathi's round button up, down and across to either side of the page, when the admin turned that on for the bank.
// Only the button moves; the card follows it. A tap still opens the card, and a drag never does. Nothing on the bank's page is touched.
export const SIZE = 68
const MARGIN = 8
const KEY = 'sathi-button'

export interface Point { x: number; y: number }

/** A bank's menu usually runs along the top: the card stops short of it and scrolls inside instead. */
const TOP_BAR = 112
const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), Math.max(low, high))

/** Keeps the whole button on the screen. x and y are its top-left corner. */
export const keepOnScreen = (p: Point, width: number, height: number): Point =>
  ({ x: clamp(p.x, MARGIN, width - SIZE - MARGIN), y: clamp(p.y, MARGIN, height - SIZE - MARGIN) })

/** Where the button rests: at the left or the right edge, whichever is nearer. Never in the middle, over the bank's page. */
export function docked(p: Point, width: number, height: number): Point {
  const held = keepOnScreen(p, width, height)
  return { x: held.x + SIZE / 2 < width / 2 ? MARGIN : Math.max(MARGIN, width - SIZE - MARGIN), y: held.y }
}

/** Past an edge the button gives a little (a quarter of the way, never off the screen) and settles back when let go. */
export function resist(p: Point, width: number, height: number): Point {
  const held = keepOnScreen(p, width, height)
  const give = (raw: number, kept: number) => kept + clamp((raw - kept) / 4, -MARGIN, MARGIN)
  return { x: give(p.x, held.x), y: give(p.y, held.y) }
}

/** Where the card goes for a button at p: above it in the lower half of the screen, below it in the upper half, lined up with the button's edge. */
export function cardAnchor(p: Point, width: number, height: number) {
  const card = Math.min(380, width - 32)
  const above = p.y + SIZE / 2 > height / 2
  const below = Math.max(TOP_BAR, p.y + SIZE + 8)
  return {
    width: card,
    left: clamp(p.x + SIZE - card, 16, width - card - 16),
    above,
    // Distance from the bottom edge (card above the button) or the top edge (card below it), and the room left for the card.
    edge: above ? height - p.y + 8 : below,
    room: Math.max(240, above ? p.y - 8 - TOP_BAR : height - below - 16),
  }
}

function saved(): Point | null {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Point> | null
    return value && Number.isFinite(value.x) && Number.isFinite(value.y) ? { x: value.x!, y: value.y! } : null
  } catch {
    return null
  }
}

export function makeDraggable(host: HTMLElement, fab: HTMLElement) {
  let pos = saved()
  host.dataset.drag = ''
  // Free while being dragged; on a side the moment it is let go, and when it is put back after a page load.
  const apply = (within = docked) => {
    if (!pos) return
    pos = within(pos, innerWidth, innerHeight)
    const card = cardAnchor(pos, innerWidth, innerHeight)
    // Set with the CSSOM, which a bank's style-src does not block.
    for (const [name, value] of Object.entries({ '--fx': pos.x, '--fy': pos.y, '--cx': card.left, '--cy': card.edge, '--cw': card.width, '--ch': card.room }))
      host.style.setProperty(name, `${Math.round(value)}px`)
    host.dataset.placed = ''
    if (card.above) host.dataset.above = ''
    else delete host.dataset.above
  }
  apply()
  addEventListener('resize', () => apply())

  let start: { id: number; px: number; py: number; ox: number; oy: number } | null = null
  let moved = false
  let justDragged = false
  fab.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return
    const box = fab.getBoundingClientRect()
    start = { id: event.pointerId, px: event.clientX, py: event.clientY, ox: box.left, oy: box.top }
    moved = false
    // From the first press, so a fast drag that leaves the button is still followed.
    fab.setPointerCapture(event.pointerId)
  })
  fab.addEventListener('pointermove', (event) => {
    if (!start || event.pointerId !== start.id) return
    const dx = event.clientX - start.px
    const dy = event.clientY - start.py
    if (!moved && Math.hypot(dx, dy) < 6) return
    moved = true
    host.dataset.dragging = ''
    pos = { x: start.ox + dx, y: start.oy + dy }
    apply(resist)
  })
  const end = (event: PointerEvent) => {
    if (!start || event.pointerId !== start.id) return
    start = null
    if (!moved) return
    delete host.dataset.dragging
    apply()
    // The click that follows the end of a drag must not open or close the card.
    justDragged = true
    setTimeout(() => { justDragged = false }, 0)
    try {
      localStorage.setItem(KEY, JSON.stringify(pos))
    } catch {
      // Private browsing: the button stays where it was put until the page closes.
    }
  }
  fab.addEventListener('pointerup', end)
  fab.addEventListener('pointercancel', end)
  fab.addEventListener('click', (event) => {
    if (!justDragged) return
    event.stopImmediatePropagation()
    event.preventDefault()
  }, true)
}
