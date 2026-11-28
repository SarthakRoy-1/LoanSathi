// The lender's pages around the application. Every figure shown here is read from the pack.
import { findOffer, LANGS } from './journey.ts'
import type { Lang, Pack } from './journey.ts'
import { el } from './dom.ts'
import { icon } from './icons.ts'
import type { IconName } from './icons.ts'
import { SCORE_MAX, SCORE_MIN, scoreBand } from './score.ts'

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const field = (pack: Pack, id: string) => pack.screens.flatMap((s) => s.fields).find((f) => f.id === id)!
const card = (title: string, ...children: Node[]) => el('div', { className: 'card' }, el('h2', { textContent: title }), ...children)
const iconRow = (name: IconName, textContent: string) => el('li', {}, icon(name), el('span', { textContent }))
const rows = (name: IconName[], texts: string[]) => el('ul', { className: 'rows' }, ...texts.map((text, i) => iconRow(name[i], text)))
/** A section that starts folded, so the first view stays short. */
const disclosure = (title: string, ...children: Node[]) =>
  el('details', { className: 'more' }, el('summary', { textContent: title }), el('div', { className: 'more-body' }, ...children))
const terms = (list: [string, string][]) =>
  el('dl', {}, ...list.map(([name, value]) => el('div', {}, el('dt', { textContent: name }), el('dd', { textContent: value }))))

/** The app bar: back arrow once inside the application, brand, language. */
export function topBar(pack: Pack, lang: Lang, back: (() => void) | null, setLang: (lang: Lang) => void): HTMLElement {
  const select = el('select', { id: 'lang' })
  for (const code of LANGS) select.append(el('option', { value: code, textContent: pack.languages[code] }))
  select.value = lang
  select.onchange = () => setLang(select.value as Lang)
  select.setAttribute('aria-label', pack.ui.language[lang])

  let lead: HTMLElement = el('span', { className: 'brand-mark', textContent: 'VK' })
  if (back) {
    lead = el('button', { type: 'button', id: 'back', className: 'back' }, icon('back'))
    lead.setAttribute('aria-label', pack.ui.back[lang])
    lead.onclick = back
  }
  return el('div', { className: 'bar' }, lead,
    el('span', { className: 'brand' }, el('strong', { textContent: pack.app }), el('small', { textContent: pack.ui.tagline[lang] })),
    select)
}

export function homePage(pack: Pack, lang: Lang, heading: HTMLElement, intro: HTMLElement, form: HTMLElement, askSathi: () => void): HTMLElement[] {
  const t = (key: string) => pack.ui[key][lang]
  const optionLabel = (id: string, value: number) => field(pack, id).options!.find((o) => o.value === String(value))!.label[lang]

  const assistant = el('button', { type: 'button', className: 'assistant' }, icon('mic'),
    el('span', {}, el('strong', { textContent: `${t('sathiName')} · ${t('voiceTitle')}` }), el('small', { textContent: t('voiceText') })))
  assistant.onclick = askSathi

  const hero = el('section', { className: 'hero' }, heading, intro,
    el('img', { src: '/shop.svg', alt: '', width: 360, height: 200 }),
    rows(['mic', 'file', 'shield'], ['pointVoice', 'pointClear', 'pointControl'].map(t)), form, assistant)

  const examples = pack.terms.examples.map((e) => findOffer(pack, String(e.amount), String(e.tenureMonths))!)
  const offers = el('ul', { className: 'offers' }, ...examples.map((o) => el('li', { className: 'card' },
    el('div', {}, el('strong', { textContent: money.format(o.amount) }), el('span', { textContent: optionLabel('tenure', o.tenureMonths) })),
    el('div', {}, el('strong', { textContent: money.format(o.kfs.emi) }), el('span', { textContent: t('perMonth') })),
    el('small', { textContent: `${t('apr')} ${o.kfs.apr}% · ${t('totalPayable')} ${money.format(o.kfs.totalPayable)}` }))))

  const steps = el('ol', { className: 'steps' },
    ...pack.screens.slice(1).map((s) => el('li', {}, el('strong', { textContent: s.title[lang] }), el('span', { textContent: s.explain[lang] }))))

  const questions: [string, string][] = [['faqSign', 'faqSignA'], ['faqPay', 'faqPayA']]
  return [el('div', { className: 'page' }, hero,
    el('section', {}, el('h2', { textContent: t('ratesTitle') }), offers),
    disclosure(t('howTitle'), steps),
    disclosure(t('docsTitle'), rows(['smartphone', 'file', 'bank'], ['docMobile', 'docStatement', 'docAccount'].map(t))),
    // Questions are shown in full, so no nested accordion is needed.
    disclosure(t('faqTitle'), ...questions.map(([q, a]) => el('div', { className: 'faq' }, el('strong', { textContent: t(q) }), el('p', { textContent: t(a) })))),
    disclosure(pack.ui.safetyTitle[lang], safetyRows(pack, lang)))]
}

export function progress(pack: Pack, lang: Lang, step: number): HTMLElement {
  const screens = pack.screens.slice(1)
  const count = pack.ui.stepOf[lang].replace('{n}', String(step)).replace('{total}', String(screens.length))
  const items = screens.map((s, i) => {
    const done = i + 1 < step
    const item = el('li', { className: done ? 'done' : '' }, done ? icon('check') : document.createTextNode(String(i + 1)))
    item.setAttribute('aria-label', s.title[lang])
    if (i + 1 === step) item.setAttribute('aria-current', 'step')
    return item
  })
  return el('div', { className: 'progress' }, el('ol', {}, ...items), el('p', { textContent: count }))
}

/** A half-circle meter for the sample credit score. The number and band are text; the drawing is decoration. */
export function scoreCard(pack: Pack, lang: Lang, score: number): HTMLElement {
  const t = (key: string) => pack.ui[key][lang]
  const band = scoreBand(score)
  const arc = (className: string, filled: number) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    // pathLength makes the dash length a percentage of the arc.
    for (const [key, value] of Object.entries({ class: className, d: 'M12 100a88 88 0 0 1 176 0', pathLength: '100', 'stroke-dasharray': `${filled} 100` }))
      path.setAttribute(key, value)
    return path
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 200 112')
  svg.setAttribute('aria-hidden', 'true')
  svg.append(arc('track', 100), arc('level', ((score - SCORE_MIN) / (SCORE_MAX - SCORE_MIN)) * 100))
  const box = card(t('scoreTitle'),
    el('div', { className: 'meter' }, svg,
      el('p', {}, el('strong', { textContent: String(score) }), el('span', { textContent: t(band) })),
      el('small', { textContent: t('scoreRange') })),
    terms([[t('yourRate'), `${pack.terms.interestRate}%`]]),
    el('p', { className: 'hint', textContent: t('scoreNote') }))
  box.classList.add('score', band)
  return box
}

/** The chosen offer, or null until both the amount and the months are picked. */
export function loanSummary(pack: Pack, lang: Lang, values: Record<string, string>): HTMLElement | null {
  const offer = findOffer(pack, values.loan_amount, values.tenure)
  if (!offer) return null
  const chosen = (id: string) => field(pack, id).options!.find((o) => o.value === values[id])!.label[lang]
  const box = card(pack.ui.summaryTitle[lang], terms([
    [field(pack, 'loan_amount').label[lang], money.format(offer.amount)],
    [field(pack, 'tenure').label[lang], chosen('tenure')],
    [pack.ui.emi[lang], money.format(offer.kfs.emi)],
    [pack.ui.totalPayable[lang], money.format(offer.kfs.totalPayable)],
  ]))
  box.classList.add('summary')
  return box
}

export function safetyCard(pack: Pack, lang: Lang): HTMLElement {
  return card(pack.ui.safetyTitle[lang], safetyRows(pack, lang))
}

function safetyRows(pack: Pack, lang: Lang): HTMLElement {
  return rows(['shield', 'phone'], [pack.ui.safetyText[lang], `${pack.ui.helpline[lang]}: ${pack.helpline}`])
}

export function siteFooter(pack: Pack, lang: Lang): HTMLElement[] {
  return [el('p', { textContent: `${pack.ui.helpline[lang]}: ${pack.helpline}` }), el('p', { textContent: pack.ui.footerNote[lang] })]
}
