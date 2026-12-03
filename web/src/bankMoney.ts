// The money pages: statement, send money, bills, deposits and cards. Sathi cannot act on any of them.
import { CARD_SWITCHES, checkAmount, maturity, MIN_DEPOSIT, MIN_MONTHLY, recurringMaturity, statementCsv } from './account.ts'
import type { BankAction } from './account.ts'
import { activity, button, carousel, empty, finder, innerTabs, menu, shortcut, tile, words } from './bankUi.ts'
import type { BankPage } from './bankUi.ts'
import type { Bank } from './journey.ts'
import { el } from './dom.ts'
import { icon } from './icons.ts'
import { card, money, terms } from './site.ts'

const note = (page: BankPage) => el('p', { className: 'hint', textContent: words(page)('noMoney') })

/** Asks before anything leaves the account, then shows a receipt. Nothing changes until "Confirm". */
function confirmInside(page: BankPage, box: HTMLElement, question: string, details: [string, string][], action: BankAction) {
  const t = words(page)
  const confirm = button(t('confirmButton'), async () => {
    // One press, one payment: the button stays off while the bank answers.
    confirm.disabled = true
    const refusal = await page.store.act(action)
    if (refusal) return box.replaceChildren(el('p', { className: 'error', textContent: t(refusal) }), button(t('back'), page.redraw))
    box.replaceChildren(el('h2', { textContent: t('paymentDone') }), terms(details), note(page), button(t('doneButton'), page.redraw))
  })
  box.replaceChildren(el('h2', { textContent: question }), terms(details), note(page), confirm, button(t('cancelButtonShort'), page.redraw, 'button secondary'))
  box.scrollIntoView({ block: 'nearest' })
}

/** A box for a whole number of rupees. */
function amountInput(label: string): [HTMLElement, HTMLInputElement] {
  const input = el('input', { type: 'text', id: 'bank-amount', inputMode: 'numeric', autocomplete: 'off', maxLength: 6 })
  input.oninput = () => (input.value = input.value.replace(/\D/g, ''))
  return [el('div', { className: 'field' }, el('label', { htmlFor: input.id, textContent: label }), input), input]
}

/** Tap targets for picking one thing. */
function chooser<T>(items: T[], name: (item: T) => string, start: number, picked: (item: T) => void): HTMLElement {
  const chips = items.map((item) => button(name(item), () => mark(item), 'chip'))
  const mark = (item: T) => {
    chips.forEach((chip, i) => chip.setAttribute('aria-pressed', String(items[i] === item)))
    picked(item)
  }
  mark(items[start])
  return el('div', { className: 'chips' }, ...chips)
}

export function accounts(page: BankPage): Node[] {
  const t = words(page)
  const { account, pack } = page
  const list = el('div', {})
  const filters: [string, (amount: number) => boolean][] = [['filterAll', () => true], ['filterIn', (a) => a > 0], ['filterOut', (a) => a < 0]]
  const pick = chooser(filters, ([key]) => t(key), 0, ([, keep]) => list.replaceChildren(activity(page, account.entries.filter((e) => keep(e.amount)))))
  return [card(t('savings'), el('p', { className: 'figure', textContent: money.format(account.balance) }),
    el('p', { className: 'hint', textContent: `${pack.bank.account} · ${t('sampleData')}` })),
    card(t('statement'), pick, list, button(t('downloadStatement'), () => {
      // The mark at the start lets spreadsheet programs read Hindi.
      const file = URL.createObjectURL(new Blob(['\ufeff' + statementCsv(pack, page.lang, account)], { type: 'text/csv' }))
      el('a', { href: file, download: 'kiranpath-prototype-statement.csv' }).click()
      setTimeout(() => URL.revokeObjectURL(file), 1000)
    }, 'button secondary'))]
}

/** Only saved sample payees can be chosen: there is no box for an account, UPI or mobile number. */
export function pay(page: BankPage): Node[] {
  const t = words(page)
  const { account, pack, lang, section } = page
  const box = el('div', { className: 'card' })
  let payee = pack.bank.payees.find((p) => p.id === section) ?? pack.bank.payees[0]
  const who = el('div', {})
  const search = finder(t('findPayee'), pack.bank.payees, (p) => p.name[lang], (found) => {
    if (found.length) who.replaceChildren(chooser(found, (p) => p.name[lang], Math.max(0, found.indexOf(payee)), (p) => (payee = p)))
    else who.replaceChildren(el('p', { className: 'hint', textContent: t('nothingFound') }))
  })
  const [field, input] = amountInput(t('amountLabel'))
  const error = el('p', { className: 'error' })
  error.setAttribute('role', 'alert')
  const next = button(t('reviewButton'), () => {
    const amount = Number(input.value)
    // A search that matches nobody must not send to the payee picked before it.
    const refusal = who.querySelector('.chips') ? checkAmount(account, amount) : 'nothingFound'
    if (refusal) return void (error.textContent = t(refusal))
    const chosen = payee
    confirmInside(page, box, t('sendTitle'), [[t('payTo'), chosen.name[lang]], [t('amountLabel'), money.format(amount)]],
      { type: 'transfer', payee: chosen.id, amount })
  })
  box.append(el('h2', { textContent: t('payTo') }), search, who, field, error, next, note(page))
  return [box,
    el('div', { className: 'tiles' }, shortcut('bank', t('statement'), '#accounts'), shortcut('receipt', t('navBills'), '#bills')),
    card(t('balanceLabel'), el('p', { className: 'figure', textContent: money.format(account.balance) }))]
}

function billCard(page: BankPage, bill: Bank['bills'][number]): HTMLElement {
  const t = words(page)
  const { account, lang, pack } = page
  const box = el('div', { className: 'card' })
  const details: [string, string][] = [[t('dueLabel'), bill.due[lang]], [t('amountLabel'), money.format(bill.amount)]]
  box.append(el('h2', { textContent: bill.name[lang] }), terms(details),
    account.paidBills.has(bill.id) ? el('p', { className: 'paid', textContent: t('paidLabel') })
      : button(t('payButton'), () => confirmInside(page, box, bill.name[lang], details, { type: 'bill', bill: bill.id })))
  return box
}

export function bills(page: BankPage): Node[] {
  const t = words(page)
  const { account, pack, lang, section } = page
  const chosen = pack.bank.bills.find((b) => b.id === section)
  const grid = el('div', { className: 'grid' })
  const search = finder(t('findBill'), pack.bank.bills, (b) => b.name[lang], (found) =>
    grid.replaceChildren(...(found.length
      ? found.map((b) => shortcut(b.icon, b.name[lang], `#bills/${b.id}`))
      : [el('p', { className: 'hint', textContent: t('nothingFound') })])))
  const due = pack.bank.bills.filter((b) => !account.paidBills.has(b.id))
  const paid = pack.bank.bills.filter((b) => account.paidBills.has(b.id))
  return [
    el('div', { className: 'banner' }, el('p', { textContent: t('billsBanner') })),
    ...(chosen ? [billCard(page, chosen)] : []),
    card(t('payCategories'), search, grid),
    ...due.filter((b) => b !== chosen).map((b) => billCard(page, b)),
    card(t('paidBills'), paid.length
      ? terms(paid.map((b) => [b.name[lang], money.format(b.amount)]))
      : el('p', { className: 'hint', textContent: t('noPaidBills') })),
  ]
}

export function deposits(page: BankPage): Node[] {
  const t = words(page)
  const { account, pack, section } = page
  const recurring = section === 'rd'
  const months = (value: number) => t('monthsLabel').replace('{months}', String(value))
  const least = recurring ? MIN_MONTHLY : MIN_DEPOSIT
  const worth = recurring ? recurringMaturity : maturity
  const box = el('div', { className: 'card' })
  const [field, input] = amountInput(t(recurring ? 'monthlyAmount' : 'amountLabel'))
  const result = el('p', { className: 'hint' })
  result.setAttribute('aria-live', 'polite')
  let plan = pack.bank.deposits[1]
  const show = () => {
    const amount = Number(input.value)
    result.textContent = amount >= least
      ? t('maturityLabel').replace('{value}', money.format(worth(amount, plan.months, plan.rate)))
      : t('minDeposit').replace('{value}', money.format(least))
  }
  const period = chooser(pack.bank.deposits, (d) => `${months(d.months)} · ${d.rate}%`, 1, (d) => {
    plan = d
    show()
  })
  input.addEventListener('input', show)
  const title = t(recurring ? 'openRecurring' : 'openDeposit')
  const open = button(title, () => {
    const amount = Number(input.value)
    const refusal = checkAmount(account, amount, least)
    if (refusal) return void (result.textContent = t(refusal))
    confirmInside(page, box, title, [[t(recurring ? 'monthlyAmount' : 'amountLabel'), money.format(amount)], [months(plan.months), `${plan.rate}%`]],
      { type: 'deposit', months: plan.months, amount, recurring })
  })
  box.append(el('h2', { textContent: t('depositRates') }), period, field, result, open, note(page))
  const mine = account.deposits.length
    ? [card(t('yourDeposits'), terms(account.deposits.map((d) =>
      [`${t(d.recurring ? 'recurringEntry' : 'depositEntry')} · ${money.format(d.amount)} · ${months(d.months)}`, money.format(d.maturity)])))]
    : []
  return [innerTabs('deposits', recurring ? 'rd' : '', [['', t('depositEntry')], ['rd', t('recurringEntry')]]), box, ...mine,
    carousel(pack.bank.deposits.map((d, i) => tile((['violet', 'sky', 'gold'] as const)[i % 3], 'wallet', `${d.rate}%`,
      `${t(recurring ? 'recurringEntry' : 'depositEntry')} · ${months(d.months)}`, t('sampleData'), recurring ? '#deposits/rd' : '#deposits')))]
}

export function cards(page: BankPage): Node[] {
  const t = words(page)
  const { account, pack, lang, name, section } = page
  const inactive = section === 'inactive'
  const locked = account.cardSwitches.has('lockCard')
  const tabs = innerTabs('cards', inactive ? 'inactive' : '', [['', t('activeCards')], ['inactive', t('inactiveCards')]])
  // A locked card is the only way a card becomes inactive here.
  if (inactive !== locked) return [tabs, empty('card', t(inactive ? 'noInactive' : 'noActive'))]

  const plastic = el('div', { className: 'plastic' },
    el('span', {}, el('strong', { textContent: pack.app }), el('small', { textContent: t('debitCard') })),
    el('b', { textContent: pack.bank.card }),
    el('span', {}, el('strong', { textContent: name || pack.bank.holder[lang] }), el('small', { textContent: `${t('linkedAccount')} ${pack.bank.account}` })))
  const error = el('p', { className: 'error' })
  error.setAttribute('role', 'alert')
  const switches = CARD_SWITCHES.map((key) => {
    const input = el('input', { type: 'checkbox', id: key, className: 'switch', checked: account.cardSwitches.has(key) })
    input.onchange = async () => {
      const on = input.checked
      input.disabled = true
      const refusal = await page.store.act({ type: 'switch', name: key, on })
      input.disabled = false
      if (refusal) {
        input.checked = !on
        error.textContent = t(refusal)
      } else if (key === 'lockCard') location.hash = on ? '#cards/inactive' : '#cards'
    }
    return el('div', { className: 'toggle-row' }, el('label', { htmlFor: key, textContent: t(key) }), input)
  })
  return [tabs,
    tile('gold', 'card', t('adCardTitle'), t('adCardText'), t('knowMore'), '#help'),
    el('h2', { textContent: t('debitCard') }), plastic, el('p', { className: 'hint', textContent: t('sampleData') }),
    card(t('cardControls'), ...switches, error),
    menu([['help', t('navHelp'), '#help'], ['bank', t('statement'), '#accounts'], ['shield', t('safetyTitle'), '#help/safety']]),
    el('div', { className: 'tiles-two' }, tile('violet', 'wallet', t('adDepositTitle'), t('adDepositText'), t('openDeposit'), '#deposits'),
      tile('sky', 'percent', t('navLoans'), t('seeCharges'), t('knowMore'), '#loans')),
    el('p', { className: 'secure' }, icon('shield'), el('span', { textContent: t('adSafetyText') })),
  ]
}
