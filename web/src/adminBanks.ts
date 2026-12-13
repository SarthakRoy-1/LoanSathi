// The banks list and the "Add bank" dialog.
import { el } from './dom.ts'
import { call, why } from './adminCall.ts'
import { icon } from './adminIcons.ts'
import { timeEl } from './adminTime.ts'
import { busy, button, emptyState, failField, field, modal, pageHead, pill, skeleton, stopOnError, toast } from './adminUi.ts'

export interface Bank { id: number; name: string; origin: string; status: 'waiting' | 'connected' | 'disabled'; paired: number | null
  /** Journey pack: last uploaded here by an admin, and last taken from the bank's own site. */
  uploaded: number | null; updated: number | null }

/** "Uploaded 2 days ago" and "From bank site 3 h ago", or that there is nothing yet. */
export function packTimes(bank: Bank): Node[] {
  const lines = ([['Uploaded ', bank.uploaded], ['From bank site ', bank.updated]] as const).flatMap(([words, at]) => (at ? [el('span', { className: 'sub' }, document.createTextNode(words), timeEl(at))] : []))
  return lines.length ? lines : [el('span', { className: 'muted', textContent: 'Not recorded' })]
}

function addBankDialog() {
  modal('Add a bank', (close) => {
    const name = el('input', { required: true, maxLength: 80, autocomplete: 'off', placeholder: 'Kiranpath Bank' })
    const origin = el('input', { type: 'url', required: true, autocomplete: 'off', placeholder: 'https://bank.example', inputMode: 'url' })
    const submit = button('Add bank', 'primary')
    submit.type = 'submit'
    const form = el('form', { noValidate: true },
      field('Bank name', name),
      field('Exact web address', origin, 'Where the bank\'s pages are served. https only, or http for localhost.'),
      el('div', { className: 'dialog-foot' }, button('Cancel', 'ghost', close), submit))
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      failField(name); failField(origin)
      if (!name.value.trim()) return failField(name, 'Give the bank a name.'), name.focus()
      if (!origin.value.trim()) return failField(origin, 'Enter the web address.'), origin.focus()
      const { status, data } = await busy(submit, 'Adding…', () => call('banks', { name: name.value, origin: origin.value }))
      if (status === 200) {
        close()
        toast('Bank added. Now connect it.')
        location.hash = `#/banks/${data.id}`
        return
      }
      if (data.error === 'badName') return failField(name, why(data)), name.focus()
      if (data.error === 'badOrigin') return failField(origin, why(data)), origin.focus()
      toast(why(data), 'error')
    })
    return [form]
  })
}

export async function banksView(view: HTMLElement) {
  const add = button('Add bank', 'primary', addBankDialog, 'add')
  const head = pageHead('Banks', 'The banks that show Sathi on their pages.', add)
  const draw = async () => {
    view.replaceChildren(head, skeleton(4))
    const result = await call('banks')
    if (stopOnError(view, head, [result], draw, why)) return
    const banks = result.data.banks as Bank[]
    if (!banks.length) return void view.replaceChildren(head, emptyState('account_balance', 'No banks yet',
      'Add a bank to get its pairing code and the lines its developer needs.', button('Add the first bank', 'primary', addBankDialog, 'add')))
    const cell = (label: string, ...children: Node[]) => el('td', { className: 'cell' }, el('span', { className: 'cell-label', textContent: label }), ...children)
    const rows = banks.map((bank) => {
      const link = el('a', { className: 'row-link', href: `#/banks/${bank.id}`, textContent: bank.name })
      const row = el('tr', { className: 'click-row' },
        el('td', { className: 'cell main' }, link, el('span', { className: 'sub mono', textContent: bank.origin })),
        cell('Status', pill(bank.status)),
        cell('Paired', bank.paired ? timeEl(bank.paired) : el('span', { className: 'muted', textContent: 'Not yet' })),
        cell('Journey pack', ...packTimes(bank)),
        el('td', { className: 'cell go' }, icon('arrow_back', 18)))
      row.addEventListener('click', (event) => { if (!(event.target as HTMLElement).closest('a')) link.click() })
      return row
    })
    view.replaceChildren(head, el('div', { className: 'card flush' }, el('table', { className: 'table' },
      el('thead', {}, el('tr', {}, ...['Bank', 'Status', 'Paired', 'Journey pack', ''].map((h) => el('th', { scope: 'col', textContent: h })))),
      el('tbody', {}, ...rows))))
  }
  await draw()
}
