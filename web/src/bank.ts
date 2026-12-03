// The bank app around the loan application: its header, home screen, bottom bar and page chooser.
// All account details are made-up samples from the pack. No money exists and nothing is sent anywhere.
import { bills } from './bankBills.ts'
import { cards, offers } from './bankCards.ts'
import { accounts, deposits, pay } from './bankMoney.ts'
import { signOut } from './authClient.ts'
import { alerts, help, profile, search, settings } from './bankMore.ts'
import { services } from './bankServices.ts'
import { activity, button, carousel, more, picture, shortcut, TAB_TITLES, tile, words } from './bankUi.ts'
import type { BankPage, Tab } from './bankUi.ts'
import { findOffer } from './journey.ts'
import { el } from './dom.ts'
import { icon } from './icons.ts'
import type { IconName } from './icons.ts'
import { card, field, logo, money, scoreCard, steps, terms } from './site.ts'

export { TAB_TITLES, tabFrom } from './bankUi.ts'
export type { BankPage, Tab } from './bankUi.ts'

/** The pages the bottom bar leads to. */
const MAIN: readonly [IconName, Tab][] = [['home', 'home'], ['receipt', 'bills'], ['wallet', 'deposits'], ['card', 'cards'], ['help', 'help']]

/** The rest of the pages, listed too where the screen is wide enough for a side menu. */
const MORE: readonly [IconName, Tab][] = [['bank', 'accounts'], ['send', 'pay'], ['percent', 'loans'], ['gauge', 'score'], ['file', 'services'], ['user', 'profile'], ['settings', 'settings']]

/** Asks before ending the session. Logging out clears everything typed or changed, by loading the app afresh. */
function askLogout(page: BankPage) {
  const t = words(page)
  const box = el('dialog', { className: 'logout' })
  box.append(el('span', { className: 'face' }, icon('power')), el('p', { textContent: t('logoutAsk') }),
    el('div', { className: 'pair' }, button(t('cancelButtonShort'), () => box.close(), 'button secondary'),
      button(t('logoutButton'), async () => {
        await signOut()
        history.replaceState(null, '', location.pathname)
        location.reload()
      })))
  box.onclose = () => box.remove()
  document.body.append(box)
  box.showModal()
}

/** Home shows the bank's mark; the bottom bar's pages show their title; every other page can go back. */
export function bankHeader(page: BankPage): HTMLElement {
  const t = words(page)
  const round = (glyph: IconName, label: string, node: HTMLElement) => {
    node.className = 'round'
    node.append(icon(glyph))
    node.setAttribute('aria-label', label)
    return node
  }
  const power = round('power', t('logoutButton'), el('button', { type: 'button' }))
  power.onclick = () => askLogout(page)
  const actions = el('div', { className: 'rounds' },
    round('bell', t('navAlerts'), el('a', { href: '#alerts' })), round('search', t('navSearch'), el('a', { href: '#search' })), power)

  if (page.tab === 'home') {
    const who = el('a', { href: '#profile', className: 'who' }, logo(),
      el('span', { className: 'brand' }, el('strong', { textContent: page.pack.app }), el('small', { textContent: t('tagline') })))
    who.setAttribute('aria-label', `${t('navProfile')}: ${page.pack.app}`)
    return el('div', { className: 'bar' }, who, actions)
  }
  if (MAIN.some(([, tab]) => tab === page.tab)) return el('div', { className: 'bar titled' }, page.heading, actions)
  const back = el('button', { type: 'button', id: 'back', className: 'back' }, icon('back'))
  back.setAttribute('aria-label', t('back'))
  back.onclick = () => (location.hash = '')
  return el('div', { className: 'bar' }, back, page.heading)
}

/** Each entry is its own page with its own address, so the phone's back button works. */
function bottomBar(page: BankPage): HTMLElement {
  const t = words(page)
  const links = [...MAIN, ...MORE].map(([glyph, tab], i) => {
    const link = shortcut(glyph, t(TAB_TITLES[tab]), tab === 'home' ? '#' : `#${tab}`)
    if (i >= MAIN.length) link.className = 'wide-only'
    if (tab === page.tab) link.setAttribute('aria-current', 'page')
    return link
  })
  const nav = el('nav', { className: 'app-nav' }, ...links)
  nav.setAttribute('aria-label', page.pack.app)
  return nav
}

/** The account line, the balance (hidden until asked for) and a summary that can be folded away. */
function balancePanel(page: BankPage): HTMLElement {
  const t = words(page)
  const { pack, account } = page
  const label = el('span', { textContent: t('viewBalance') })
  const toggle = el('button', { type: 'button', className: 'balance' }, label, icon('eye'))
  toggle.setAttribute('aria-pressed', 'false')
  toggle.onclick = () => {
    const shown = toggle.getAttribute('aria-pressed') === 'false'
    toggle.setAttribute('aria-pressed', String(shown))
    label.textContent = shown ? money.format(account.balance) : t('viewBalance')
  }

  const views: [IconName, string, () => HTMLElement][] = [
    ['card', 'navCards', () => tile('gold', 'card', t('adCardTitle'), t('adCardText'), t('knowMore'), '#cards')],
    ['wallet', 'navDeposits', () => tile('violet', 'wallet', t('adDepositTitle'), t('adDepositText'), t('openDeposit'), '#deposits')],
    ['percent', 'navLoans', () => tile('sky', 'percent', t('heroAmount').replace('{amount}', money.format(pack.terms.maxAmount)),
      t('heroRate').replace('{rate}', String(pack.terms.interestRate)), t('seeCharges'), '#loans')],
    ['gauge', 'navScore', () => tile('rose', 'gauge', `${t('scoreTitle')}: ${page.score}`, t('scoreRange'), t('knowMore'), '#score')],
  ]
  const panel = el('div', { className: 'preview' })
  const tabs = views.map(([glyph, key, view]) => {
    const tab = el('button', { type: 'button' }, icon(glyph), el('span', { textContent: t(key) }))
    tab.onclick = () => {
      tabs.forEach((other) => other.setAttribute('aria-pressed', String(other === tab)))
      panel.replaceChildren(view())
    }
    return tab
  })
  tabs[0].click()
  const summary = el('div', { className: 'summary-box', hidden: account.summaryHidden }, el('div', { className: 'quick' }, ...tabs), panel)
  const fold = button(t(account.summaryHidden ? 'showSummary' : 'hideSummary'), () => {
    account.summaryHidden = summary.hidden = !summary.hidden
    fold.textContent = t(summary.hidden ? 'showSummary' : 'hideSummary')
  }, 'link')

  return el('section', { className: 'hero' },
    el('p', { className: 'account' }, el('span', { textContent: `${t('savings')} ${pack.bank.account}` }),
      el('a', { href: '#accounts', textContent: t('manageAccount') })),
    toggle, el('p', { className: 'sample', textContent: t('sampleData') }), more(t('statement'), '#accounts'), summary, fold)
}

function home(page: BankPage): HTMLElement[] {
  const { pack, lang, heading, start, account } = page
  const t = words(page)
  const sathi = el('button', { type: 'button', className: 'ad ad-gold' },
    el('span', {}, el('strong', { textContent: `${t('sathiName')} · ${t('voiceTitle')}` }), el('small', { textContent: t('voiceText') })),
    el('img', { src: '/shop.svg', alt: '', width: 96, height: 53 }))
  sathi.onclick = page.askSathi
  const advert = (style: string, glyph: IconName, title: string, text: string, href: string) =>
    el('a', { href, className: `ad ${style}` }, el('span', {}, el('strong', { textContent: t(title) }), el('small', { textContent: t(text) })), picture(glyph))
  const ads = carousel([sathi, advert('ad-violet', 'card', 'adCardTitle', 'adCardText', '#cards'),
    advert('ad-green', 'wallet', 'adDepositTitle', 'adDepositText', '#deposits'), advert('ad-rose', 'shield', 'adSafetyTitle', 'adSafetyText', '#help/safety')])

  const loan = el('div', { className: 'card loan-ad' }, heading,
    el('p', { className: 'intro', textContent: t('heroRate').replace('{rate}', String(pack.terms.interestRate)) }), start,
    more(t('seeCharges'), '#loans'))

  const people = el('div', { className: 'people' }, ...pack.bank.payees.map((p) =>
    el('a', { href: `#pay/${p.id}` }, el('span', { className: 'initial', textContent: [...p.name[lang]][0] }), el('small', { textContent: p.name[lang] }))))
  const send = card(t('sendTitle'), el('a', { href: '#pay', className: 'search-link' }, icon('search'), el('span', { textContent: t('findPayee') })), people,
    el('div', { className: 'tiles' }, shortcut('receipt', t('navBills'), '#bills'), shortcut('bank', t('statement'), '#accounts'), shortcut('file', t('navServices'), '#services')))

  const due = pack.bank.bills.filter((b) => !account.paidBills.has(b.id)).slice(0, 3)
  const billCard = card(t('billsDue'), due.length
    ? terms(due.map((b) => [`${b.name[lang]} · ${b.due[lang]}`, money.format(b.amount)]))
    : el('p', { className: 'hint', textContent: t('noBills') }), more(t('navBills'), '#bills'))
  const recent = card(t('recentTitle'), activity(page, account.entries.slice(0, 3)), more(t('statement'), '#accounts'))
  return [balancePanel(page), el('div', { className: 'page sheet' }, ads, loan, send, billCard, recent, offers(page))]
}

function loans(page: BankPage): Node[] {
  const { pack, lang } = page
  const t = words(page)
  const months = (value: number) => field(pack, 'tenure').options!.find((o) => o.value === String(value))!.label[lang]
  const examples = pack.terms.examples.map((e) => findOffer(pack, String(e.amount), String(e.tenureMonths))!)
  const rates = pack.terms.rates.map((r) => r.interestRate)
  const periods = field(pack, 'tenure').options!.map((o) => Number(o.value))
  const footnote = t('rateNote')
    .replace('{low}', String(Math.min(...rates))).replace('{high}', String(Math.max(...rates)))
    .replace('{short}', String(Math.min(...periods))).replace('{long}', String(Math.max(...periods)))
  return [
    el('ul', { className: 'offers' }, ...examples.map((o) => el('li', { className: 'card' },
      el('div', {}, el('strong', { textContent: money.format(o.amount) }), el('span', { textContent: months(o.tenureMonths) })),
      el('div', {}, el('strong', { textContent: money.format(o.kfs.emi) }), el('span', { textContent: t('perMonth') })),
      el('small', { textContent: `${t('apr')} ${o.kfs.apr}% · ${t('totalPayable')} ${money.format(o.kfs.totalPayable)}` })))),
    el('a', { href: '#', className: 'button', textContent: t('start') }),
    card(t('simpleSteps'), steps([[t('stepTell'), t('stepTellText')], [t('stepCheck'), t('stepCheckText')], [t('stepSign'), t('stepSignText')]])),
    card(t('importantTitle'), el('div', {}, more(t('safetyTitle'), '#help/safety'), more(t('faqTitle'), '#help/questions'), more(t('docsTitle'), '#help/papers')),
      el('p', { className: 'hint', textContent: footnote })),
  ]
}

export function bankPage(page: BankPage): HTMLElement[] {
  const { pack, lang, tab, score } = page
  if (tab === 'home') return [...home(page), bottomBar(page)]
  const body = {
    accounts, pay, bills, deposits, cards, loans, help, profile, services, settings, alerts, search,
    score: () => [scoreCard(pack, lang, score)],
  }[tab](page)
  return [el('div', { className: 'page' }, ...body), bottomBar(page)]
}
