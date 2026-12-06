// The admins section (list, add, remove, change your own password), the key status and the activity log.
import { el } from './dom.ts'
import { call, field, say, sure, why } from './adminCall.ts'

type Status = { sarvam?: boolean; openrouter?: boolean; publicUrl?: string }

export function statusSection(status: Status) {
  const row = (label: string, set?: boolean) => el('li', { textContent: `${label}: ${set ? 'set' : 'not set'}` })
  return el('section', {}, el('h2', { textContent: 'Settings of this Sathi' }),
    el('p', { textContent: `Public address: ${status.publicUrl ?? 'unknown'}` }),
    el('ul', {}, row('Sarvam key (speech)', status.sarvam), row('OpenRouter key (language model)', status.openrouter)),
    el('p', { className: 'hint', textContent: 'Keys live in .env on the server. They are never shown here, and keyed mode is not built yet.' }))
}

export async function adminsSection(notice: HTMLElement, reload: () => void, signedOut: () => void) {
  const { data } = await call('admins')
  const admins = (data.admins as string[] | undefined) ?? []
  const run = async (action: ReturnType<typeof call>, ok: string, leave = false) => {
    const result = await action
    if (result.status !== 200) return void notice.replaceChildren(say(why(result.data)))
    if (leave) return signedOut()
    notice.replaceChildren(say(ok, 'note'))
    reload()
  }
  const list = el('ul', {}, ...admins.map((email) => el('li', {}, document.createTextNode(`${email} `),
    email === data.me ? el('span', { className: 'hint', textContent: '(you)' })
      : el('button', { className: 'danger', textContent: 'Remove', onclick: sure(`Remove ${email}? They are signed out at once.`, () => run(call('admins/remove', { email }), 'Admin removed.')) }))))

  const email = el('input', { type: 'email', required: true, autocomplete: 'off' })
  const password = el('input', { type: 'password', required: true, minLength: 12, autocomplete: 'new-password' })
  const add = el('form', {}, el('h3', { textContent: 'Add an admin' }), field('Email', email), field('Password (12 or more characters)', password),
    el('button', { type: 'submit', textContent: 'Add admin' }))
  add.addEventListener('submit', (event) => {
    event.preventDefault()
    void run(call('admins', { email: email.value, password: password.value }), 'Admin added.')
  })

  const current = el('input', { type: 'password', required: true, autocomplete: 'current-password' })
  const next = el('input', { type: 'password', required: true, minLength: 12, autocomplete: 'new-password' })
  const change = el('form', {}, el('h3', { textContent: 'Change your password' }), field('Current password', current), field('New password (12 or more characters)', next),
    el('button', { type: 'submit', textContent: 'Change password' }))
  change.addEventListener('submit', (event) => {
    event.preventDefault()
    void run(call('password', { current: current.value, next: next.value }), '', true)
  })
  return el('section', {}, el('h2', { textContent: 'Admins' }), list, add, change)
}

export async function activitySection() {
  const { data } = await call('activity')
  const rows = (data.activity as { at: number; admin: string; action: string; bank: number | null }[] | undefined) ?? []
  const table = el('table', {}, el('caption', { textContent: 'Last 100 actions, newest first' }),
    el('thead', {}, el('tr', {}, ...['Time', 'Admin', 'Action', 'Bank'].map((h) => el('th', { scope: 'col', textContent: h })))),
    el('tbody', {}, ...rows.map((r) => el('tr', {}, ...[new Date(r.at).toLocaleString(), r.admin, r.action, r.bank === null ? '' : String(r.bank)].map((text) => el('td', { textContent: text }))))))
  return el('section', {}, el('h2', { textContent: 'Activity' }), rows.length ? table : el('p', { className: 'hint', textContent: 'Nothing yet.' }))
}
