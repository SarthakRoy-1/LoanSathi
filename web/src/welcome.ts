// What a customer meets first: a greeting that asks for their language, then a short walkthrough.
import { LANGS } from './journey.ts'
import type { Lang, Pack } from './journey.ts'
import { el } from './dom.ts'
import { icon } from './icons.ts'
import { speak, stopSpeaking } from './sathi/speech.ts'
import { logo } from './site.ts'

/** Each step: what to point at on the home page, and what to say about it. */
const TOUR = [
  ['#sathi-button', 'tourStartTitle', 'tourStartText'],
  ['#start', 'tourFillTitle', 'tourFillText'],
  ['.app-nav a:last-child', 'tourSafeTitle', 'tourSafeText'],
] as const

function dialog(className: string): HTMLDialogElement {
  const box = el('dialog', { className })
  box.onclose = () => box.remove()
  document.body.append(box)
  return box
}

/** Walks through the screen, one arrow at a time. Skip, or Escape, ends it at any point. */
function tour(pack: Pack, lang: Lang) {
  const t = (key: string) => pack.ui[key][lang]
  const box = dialog('tour')
  let step = 0
  const show = () => {
    const [selector, title, text] = TOUR[step]
    const target = document.querySelector<HTMLElement>(selector)
    if (!target) return box.close()
    target.scrollIntoView({ block: 'center' })
    const at = target.getBoundingClientRect()
    // The card sits on the side of the target that has more room, with the arrow between them.
    const above = at.top + at.height / 2 > innerHeight / 2
    const gap = 8
    const ring = el('div', { className: 'tour-ring' })
    Object.assign(ring.style, { left: `${at.left - gap}px`, top: `${at.top - gap}px`, width: `${at.width + 2 * gap}px`, height: `${at.height + 2 * gap}px` })
    const arrow = el('div', { className: above ? 'tour-arrow down' : 'tour-arrow up' }, icon('back'))
    arrow.style.left = `${Math.min(Math.max(at.left + at.width / 2 - 24, 8), innerWidth - 56)}px`
    arrow.style.top = `${above ? at.top - gap - 56 : at.bottom + gap + 8}px`
    const last = step === TOUR.length - 1
    const next = el('button', { type: 'button', className: 'button', textContent: t(last ? 'tourDone' : 'tourNext') })
    next.onclick = () => {
      step++
      if (last) box.close()
      else show()
    }
    const skip = el('button', { type: 'button', className: 'link', textContent: t('tourSkip'), hidden: last })
    skip.onclick = () => box.close()
    const card = el('div', { className: 'tour-card' }, el('p', { className: 'count', textContent: `${step + 1} / ${TOUR.length}` }),
      el('h2', { textContent: t(title) }), el('p', { textContent: t(text) }), next, skip)
    if (above) card.style.bottom = `${innerHeight - at.top + gap + 64}px`
    else card.style.top = `${at.bottom + gap + 72}px`
    box.replaceChildren(ring, arrow, card)
    next.focus()
  }
  const redraw = () => show()
  addEventListener('resize', redraw)
  box.addEventListener('close', () => {
    removeEventListener('resize', redraw)
    stopSpeaking()
    window.scrollTo(0, 0)
  })
  box.showModal()
  show()
}

/** Greets the customer in all three languages and asks which one they want. */
export function welcome(pack: Pack, setLang: (lang: Lang) => void) {
  const box = dialog('welcome')
  const choose = (lang: Lang) => {
    setLang(lang)
    box.close()
    // Sound is allowed now, because the customer has just tapped.
    void speak(pack.ui.welcomeSpoken[lang], lang)
    tour(pack, lang)
  }
  const buttons = LANGS.map((lang) => {
    const button = el('button', { type: 'button', className: 'button', lang }, icon('languages'), el('span', { textContent: pack.languages[lang] }))
    button.onclick = () => choose(lang)
    return button
  })
  box.append(logo(), el('h2', { textContent: pack.app }),
    ...LANGS.map((lang) => el('p', { lang, textContent: pack.ui.welcomeAsk[lang] })), ...buttons)
  // Escape keeps the language already shown.
  box.showModal()
}
