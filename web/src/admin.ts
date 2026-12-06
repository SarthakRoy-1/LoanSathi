// The admin site: sign in, then manage the banks Sathi serves. Text goes in with textContent only.
import './admin.css'
import { el } from './dom.ts'
import { call, say, why } from './adminCall.ts'
import { banksSection } from './adminBanks.ts'
import type { Bank } from './adminBanks.ts'
import { activitySection, adminsSection, statusSection } from './adminPeople.ts'

const app = document.getElementById('app')!

function loginView() {
  const error = el('div')
  const email = el('input', { type: 'email', id: 'login-email', autocomplete: 'username', required: true })
  const password = el('input', { type: 'password', id: 'login-password', autocomplete: 'current-password', required: true })
  const form = el('form', { className: 'card' },
    el('h2', { textContent: 'Sign in' }),
    el('label', { htmlFor: email.id, textContent: 'Email' }), email,
    el('label', { htmlFor: password.id, textContent: 'Password' }), password,
    el('button', { type: 'submit', textContent: 'Sign in' }), error)
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    const { status, data } = await call('login', { email: email.value, password: password.value })
    if (status === 200) return void start()
    error.replaceChildren(say(status === 401 ? 'Wrong email or password.' : why(data)))
  })
  app.replaceChildren(el('h1', { textContent: 'Sathi admin' }), form)
}

async function mainView() {
  const { status, data } = await call('banks')
  if (status === 401) return loginView()
  if (status !== 200) return void app.replaceChildren(el('h1', { textContent: 'Sathi admin' }), say(why(data)),
    el('button', { textContent: 'Try again', onclick: start }))
  const notice = el('div')
  const reload = () => void mainView()
  const [{ data: keys }, admins, activity] = await Promise.all([call('status'), adminsSection(notice, reload, loginView), activitySection()])
  // The connect steps need the public address, which arrives with the status.
  const parts = banksSection(data.banks as Bank[], String(keys.publicUrl ?? ''), notice, reload)
  app.replaceChildren(el('h1', { textContent: 'Sathi admin' }),
    el('p', { className: 'hint', textContent: "Banks that use Sathi. A pairing code is shown once and is spent by the bank's server." }),
    notice, ...parts, statusSection(keys), admins, activity,
    el('button', { className: 'quiet', textContent: 'Sign out', onclick: async () => { await call('logout', {}); loginView() } }))
}

const start = () => void mainView()
start()
