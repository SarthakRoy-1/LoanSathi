// The activity log: the last 100 actions, newest first.
import { el } from './dom.ts'
import { call, why } from './adminCall.ts'
import type { Bank } from './adminBanks.ts'
import { timeEl } from './adminTime.ts'
import { emptyState, pageHead, skeleton, stopOnError } from './adminUi.ts'

// What each logged action means to a person.
const NAMES: Record<string, string> = {
  'bank added': 'Added a bank', 'new code': 'Made a pairing code', 'pack saved': 'Saved a journey pack', 'source of truth saved': 'Saved the source of truth', 'settings changed': 'Changed settings',
  disconnected: 'Disconnected a bank', disabled: 'Disabled a bank', 'admin added': 'Added an admin', 'admin removed': 'Removed an admin',
  'password changed': 'Changed a password', 'better voice on': 'Turned on the better voice (Sarvam)', 'better voice off': 'Turned off the better voice (Sarvam)',
  'AI understanding on': 'Turned on AI understanding (OpenRouter)', 'AI understanding off': 'Turned off AI understanding (OpenRouter)', 'sign-in failed': 'Failed sign-in', 'sign-in refused': 'Sign-in refused (too many tries)',
}
export const friendly = (action: string) => NAMES[action] ?? action

export async function activityView(view: HTMLElement) {
  const head = pageHead('Activity', 'The last 100 actions, newest first.')
  const draw = async () => {
    view.replaceChildren(head, skeleton(6))
    const [log, banks] = await Promise.all([call('activity'), call('banks')])
    if (stopOnError(view, head, [log, banks], draw, why)) return
    const names = new Map((banks.data.banks as Bank[]).map((b) => [b.id, b.name]))
    const rows = log.data.activity as { at: number; admin: string; action: string; bank: number | null }[]
    if (!rows.length) return void view.replaceChildren(head, emptyState('history', 'Nothing yet', 'Actions by admins show up here.'))
    const cell = (label: string, ...children: Node[]) => el('td', { className: 'cell' }, el('span', { className: 'cell-label', textContent: label }), ...children)
    view.replaceChildren(head, el('div', { className: 'card flush' }, el('table', { className: 'table' },
      el('thead', {}, el('tr', {}, ...['When', 'Admin', 'Action', 'Bank'].map((h) => el('th', { scope: 'col', textContent: h })))),
      el('tbody', {}, ...rows.map((r) => el('tr', {},
        cell('When', timeEl(r.at)), cell('Admin', document.createTextNode(r.admin)),
        el('td', { className: 'cell main' }, el('span', { className: r.action === 'sign-in failed' || r.action === 'sign-in refused' ? 'warn-text' : '', textContent: friendly(r.action) })),
        cell('Bank', document.createTextNode(r.bank === null ? '—' : names.get(r.bank) ?? `Bank ${r.bank}`))))))))
  }
  await draw()
}
