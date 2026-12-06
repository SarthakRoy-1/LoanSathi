// The banks section: status, connection steps, settings, pack, and the buttons that end a connection.
import { el } from './dom.ts'
import { call, field, say, sure, why } from './adminCall.ts'
import type { Result } from './adminCall.ts'

export interface Bank { id: number; name: string; origin: string; status: 'waiting' | 'connected' | 'disabled'; paired: number | null }
type Settings = { voice: boolean; lang: string; helpline: string; name: string }

/** The lines a bank's developer needs. The code itself is never put here: it is shown once, by the admin's button. */
export const connectText = (bank: Bank, publicUrl: string) => [
  "In the bank server's .env:",
  `SATHI_URL=${publicUrl}`,
  `SATHI_SITE_ID=${bank.id}`,
  'SATHI_PAIRING_CODE=   (press "New pairing code" and paste it here; it works once, for 10 minutes)',
  '',
  "In each page, with the page token the bank's server asked for:",
  `<script src="${publicUrl}/sathi.js" data-token="PAGE_TOKEN" defer></script>`,
].join('\n')

function settingsForm(bank: Bank, run: (r: () => Promise<Result>, ok?: string) => Promise<void>) {
  const voice = el('input', { type: 'checkbox' })
  const lang = el('select', {}, el('option', { value: 'en', textContent: 'English' }), el('option', { value: 'hi', textContent: 'Hindi' }))
  const helpline = el('input', { maxLength: 80, placeholder: "Empty: the pack's helpline" })
  const name = el('input', { maxLength: 30, placeholder: 'Empty: the pack\'s name for Sathi' })
  const form = el('form', {},
    el('div', {}, voice, el('label', { htmlFor: (voice.id = `v${bank.id}`), textContent: ' Voice on (off: typed questions only)' })),
    field('Default language', lang), field('Helpline', helpline), field('Name shown for Sathi', name),
    el('button', { type: 'submit', textContent: 'Save settings' }))
  void call(`banks/${bank.id}/settings`).then(({ status, data }) => {
    if (status !== 200) return
    const s = data as unknown as Settings
    voice.checked = s.voice
    lang.value = s.lang
    helpline.value = s.helpline
    name.value = s.name
  })
  form.addEventListener('submit', (event) => {
    event.preventDefault()
    void run(() => call(`banks/${bank.id}/settings`, { voice: voice.checked, lang: lang.value, helpline: helpline.value, name: name.value }), 'Settings saved.')
  })
  return form
}

export function banksSection(banks: Bank[], publicUrl: string, notice: HTMLElement, reload: () => void) {
  const run = async (action: () => Promise<Result>, ok?: string, after?: (data: Record<string, unknown>) => string) => {
    const result = await action()
    if (result.status !== 200) return void notice.replaceChildren(say(why(result.data)))
    notice.replaceChildren(...(after || ok ? [say(after ? after(result.data) : ok!, 'note')] : []))
    if (!after && !ok) reload()
  }
  const list = el('section', {}, el('h2', { textContent: 'Banks' }))
  if (!banks.length) list.append(el('p', { className: 'hint', textContent: 'No banks yet. Add one below.' }))
  for (const bank of banks) {
    const pack = el('textarea', { rows: 6, placeholder: "Paste the bank's journey pack (JSON)" })
    list.append(el('div', { className: 'bank' },
      el('strong', { textContent: bank.name }), document.createTextNode(' '),
      el('span', { className: `status ${bank.status}`, textContent: bank.status }),
      el('div', { className: 'hint', textContent: `${bank.origin} · site ${bank.id}` }),
      el('button', { textContent: 'New pairing code', onclick: () => run(() => call(`banks/${bank.id}/code`, {}), undefined,
        (d) => `Code (shown once, valid ${d.minutes} minutes): ${d.code}`) }),
      el('button', { className: 'quiet', textContent: 'Disconnect', onclick: sure(`Disconnect ${bank.name}? Its key stops working until it pairs again.`, () => run(() => call(`banks/${bank.id}/disconnect`, {}))) }),
      el('button', { className: 'danger', textContent: 'Disable', onclick: sure(`Disable ${bank.name}? Sathi stops on its pages until you make a new pairing code.`, () => run(() => call(`banks/${bank.id}/disable`, {}))) }),
      el('details', {}, el('summary', { textContent: 'Connect steps' }), el('pre', { textContent: connectText(bank, publicUrl) })),
      el('details', {}, el('summary', { textContent: 'Settings' }), settingsForm(bank, run)),
      el('details', {}, el('summary', { textContent: 'Journey pack' }), pack,
        el('button', { className: 'quiet', textContent: 'Save pack', onclick: () => run(() => call(`banks/${bank.id}/pack`, { pack: pack.value }), 'Pack saved.') }))))
  }

  const name = el('input', { required: true, maxLength: 80 })
  const origin = el('input', { type: 'url', placeholder: 'https://bank.example', required: true })
  const add = el('form', { className: 'card' }, el('h2', { textContent: 'Add a bank' }),
    field('Name', name), field('Exact web address (https, or http for localhost)', origin),
    el('button', { type: 'submit', textContent: 'Add bank' }))
  add.addEventListener('submit', (event) => {
    event.preventDefault()
    void run(() => call('banks', { name: name.value, origin: origin.value }))
  })
  return [list, add]
}
