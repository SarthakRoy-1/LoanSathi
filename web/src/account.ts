// The sample bank account and its rules, used by the browser and the server. No money exists.
import type { Bank, Lang, Pack, Text } from './journey.ts'

export const MAX_PAYMENT = 100000
export const MIN_DEPOSIT = 1000
export const MIN_MONTHLY = 100

export interface Account {
  balance: number
  /** Newest first. */
  entries: { label: Text; date: Text; amount: number }[]
  paidBills: Set<string>
  deposits: { amount: number; months: number; maturity: number; recurring: boolean }[]
  /** Notifications the user has marked as read, and whether the home summary is folded away. */
  alertsRead: boolean
  summaryHidden: boolean
  /** Card switches the user has turned on, by name. */
  cardSwitches: Set<string>
  /** Cheque books and complaints asked for, oldest first. */
  requests: string[]
}

export const openAccount = (bank: Bank): Account => ({
  balance: bank.balance, entries: [...bank.transactions], paidBills: new Set(), deposits: [], cardSwitches: new Set(), requests: [], alertsRead: false, summaryHidden: false,
})

/** The ui string key saying why money cannot leave the account. */
export type Refusal = 'badAmount' | 'noFunds' | 'alreadyPaid' | 'badRequest' | 'alreadyAsked'

export function checkAmount(account: Account, amount: number, least = 1): Refusal | null {
  if (!Number.isInteger(amount) || amount < least || amount > MAX_PAYMENT) return 'badAmount'
  return amount > account.balance ? 'noFunds' : null
}

/** Takes money out and records it, or says why not and changes nothing. */
export function debit(account: Account, amount: number, label: Text, date: Text): Refusal | null {
  const refusal = checkAmount(account, amount)
  if (refusal) return refusal
  account.balance -= amount
  account.entries.unshift({ label, date, amount: -amount })
  return null
}

export function payBill(account: Account, bill: Bank['bills'][number], date: Text): Refusal | null {
  if (account.paidBills.has(bill.id)) return 'alreadyPaid'
  const refusal = debit(account, bill.amount, bill.name, date)
  if (!refusal) account.paidBills.add(bill.id)
  return refusal
}

/** What a fixed deposit is worth at the end, with interest added every three months. */
export const maturity = (amount: number, months: number, yearlyRate: number) => Math.round(amount * (1 + yearlyRate / 400) ** (months / 3))

export function openDeposit(account: Account, amount: number, plan: Bank['deposits'][number], label: Text, date: Text): Refusal | null {
  const refusal = checkAmount(account, amount, MIN_DEPOSIT) ?? debit(account, amount, label, date)
  if (!refusal) account.deposits.push({ amount, months: plan.months, maturity: maturity(amount, plan.months, plan.rate), recurring: false })
  return refusal
}

/** What the same amount paid in every month is worth at the end: each instalment earns for the months it stays. */
export const recurringMaturity = (monthly: number, months: number, yearlyRate: number) =>
  Math.round(Array.from({ length: months }, (_, i) => monthly * (1 + yearlyRate / 400) ** ((i + 1) / 3)).reduce((sum, value) => sum + value, 0))

/** Opens a recurring deposit by taking the first instalment. */
export function openRecurring(account: Account, monthly: number, plan: Bank['deposits'][number], label: Text, date: Text): Refusal | null {
  const refusal = checkAmount(account, monthly, MIN_MONTHLY) ?? debit(account, monthly, label, date)
  if (!refusal) account.deposits.push({ amount: monthly, months: plan.months, maturity: recurringMaturity(monthly, plan.months, plan.rate), recurring: true })
  return refusal
}

export const CARD_SWITCHES = ['lockCard', 'onlinePayments', 'tapToPay']

/** What can be asked of the bank. Each can be asked once, so the demo database cannot be filled up. */
export const CHEQUE_BOOKS = ['cheque25', 'cheque50']
export const COMPLAINTS = ['complaintCard', 'complaintPayment', 'complaintApp']

/** The number shown for the request at this place in the list. */
export const reference = (index: number) => `KP-${1001 + index}`

/** The statement as a spreadsheet file. It says on its first line that it is not a bank's. */
export function statementCsv(pack: Pack, lang: Lang, account: Account): string {
  const row = (...cells: (string | number)[]) => cells.map((c) => `"${String(c).replaceAll('"', '""')}"`).join(',')
  return [row(`${pack.app} - ${pack.ui.prototypeTag[lang]}`), row(pack.ui.dateLabel[lang], pack.ui.detailLabel[lang], pack.ui.amountLabel[lang]),
    ...account.entries.map((e) => row(e.date[lang], e.label[lang], e.amount))].join('\r\n')
}

/** Everything that can change the sample account. */
export type BankAction =
  | { type: 'transfer'; payee: string; amount: number }
  | { type: 'bill'; bill: string }
  | { type: 'deposit'; months: number; amount: number; recurring: boolean }
  | { type: 'switch'; name: string; on: boolean }
  | { type: 'request'; topic: string }

/**
 * Carries out one action, in the browser or on the server. `action` is untrusted: only ids and a number are
 * taken from it, and every name, label, rate and bill amount comes from the pack.
 */
export function applyAction(account: Account, pack: Pack, action: unknown): Refusal | null {
  const { type, payee, amount, bill, months, recurring, name, on, topic } = (action ?? {}) as Record<string, unknown>
  const { bank, ui } = pack
  if (type === 'transfer') {
    const to = bank.payees.find((p) => p.id === payee)
    return to && typeof amount === 'number' ? debit(account, amount, to.name, ui.today) : 'badRequest'
  }
  if (type === 'bill') {
    const due = bank.bills.find((b) => b.id === bill)
    return due ? payBill(account, due, ui.today) : 'badRequest'
  }
  if (type === 'deposit') {
    const plan = bank.deposits.find((d) => d.months === months)
    if (!plan || typeof amount !== 'number' || typeof recurring !== 'boolean') return 'badRequest'
    return recurring ? openRecurring(account, amount, plan, ui.recurringEntry, ui.today) : openDeposit(account, amount, plan, ui.depositEntry, ui.today)
  }
  if (type === 'switch' && typeof name === 'string' && CARD_SWITCHES.includes(name) && typeof on === 'boolean') {
    if (on) account.cardSwitches.add(name)
    else account.cardSwitches.delete(name)
    return null
  }
  if (type === 'request' && typeof topic === 'string' && [...CHEQUE_BOOKS, ...COMPLAINTS].includes(topic)) {
    if (account.requests.includes(topic)) return 'alreadyAsked'
    account.requests.push(topic)
    return null
  }
  return 'badRequest'
}

/** The part of the account the server keeps, in a form that can be sent as JSON. */
export const accountState = ({ balance, entries, paidBills, deposits, cardSwitches, requests }: Account) =>
  ({ balance, entries, paidBills: [...paidBills], deposits, cardSwitches: [...cardSwitches], requests: [...requests] })
export type AccountState = ReturnType<typeof accountState>

export function takeState(account: Account, state: AccountState) {
  Object.assign(account, state, { paidBills: new Set(state.paidBills), cardSwitches: new Set(state.cardSwitches) })
}
