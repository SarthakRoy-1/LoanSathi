// The admin site: sign in, then manage the banks Sathi serves. Text goes in with textContent only.
import './admin.css'
import { el } from './dom.ts'

interface Bank { id: number; name: string; origin: string; status: 'waiting' | 'connected' | 'disabled'; paired: number | null }
const app = document.getElementById('app')!

async function call(path: string, body?: unknown): Promise<{ status: number; data: Record<string, unknown> }> {
  try {
    const response = await fetch(`/api/admin/${path}`, body === undefined
      ? undefined
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    return { status: response.status, data: await response.json().catch(() => ({})) }
  } catch {
    return { status: 0, data: { error: 'offline' } }
  }
}
// What the server's error codes mean to a person.
const WHY: Record<string, string> = {
  badName: 'Give the bank a name (up to 80 characters).',
  badOrigin: 'Use the exact web address only, like https://bank.example (http only for localhost), and one not already added.',
  offline: 'Sathi cannot be reached. Check that the server is running.',
  tooManyTries: 'Too many tries. Wait 15 minutes.',
}
const why = (data: Record<string, unknown>) =>
  (data.errors as string[] | undefined)?.join(' ') ?? WHY[String(data.error)] ?? 'That did not work. Try again.'
const say = (text: string, cls = 'error') => el('p', { className: cls, textContent: text, role: cls === 'error' ? 'alert' : 'status' })

function loginView() {
  const error = el('div')
  const email = el('input', { type: 'email', autocomplete: 'username', required: true })
  const password = el('input', { type: 'password', autocomplete: 'current-password', required: true })
  const form = el('form', { className: 'card' },
    el('h2', { textContent: 'Sign in' }),
    el('label', { textContent: 'Email' }), email,
    el('label', { textContent: 'Password' }), password,
    el('button', { type: 'submit', textContent: 'Sign in' }), error)
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    const { status, data } = await call('login', { email: email.value, password: password.value })
    if (status === 200) return void start()
    error.replaceChildren(say(status === 401 ? 'Wrong email or password.' : why(data)))
  })
  app.replaceChildren(el('h1', { textContent: 'Sathi admin' }), form)
}

async function banksView() {
  const { status, data } = await call('banks')
  if (status === 401) return loginView()
  if (status !== 200) return void app.replaceChildren(el('h1', { textContent: 'Sathi admin' }), say(why(data)),
    el('button', { textContent: 'Try again', onclick: start }))
  const banks = data.banks as Bank[]
  const notice = el('div')
  const act = (run: () => Promise<{ status: number; data: Record<string, unknown> }>, after?: (data: Record<string, unknown>) => Node) => async () => {
    const result = await run()
    if (result.status === 401) return loginView()
    if (result.status !== 200) return void notice.replaceChildren(say(why(result.data)))
    notice.replaceChildren(...(after ? [after(result.data)] : []))
    if (!after) void banksView()
  }

  const sure = (question: string, run: () => unknown) => () => { if (confirm(question)) void run() }
  const list = el('section', {}, el('h2', { textContent: 'Banks' }))
  if (!banks.length) list.append(el('p', { className: 'hint', textContent: 'No banks yet. Add one below.' }))
  for (const bank of banks) {
    const pack = el('textarea', { rows: 6, placeholder: 'Paste the bank\'s journey pack (JSON)', hidden: true })
    const row = el('div', { className: 'bank' },
      el('strong', { textContent: bank.name }), document.createTextNode(' '),
      el('span', { className: `status ${bank.status}`, textContent: bank.status }),
      el('div', { className: 'hint', textContent: bank.origin }),
      el('button', { textContent: 'New pairing code', onclick: act(() => call(`banks/${bank.id}/code`, {}),
        (d) => say(`Code (shown once, valid ${d.minutes} minutes): ${d.code}`, 'note')) }),
      el('button', { className: 'quiet', textContent: 'Pack', onclick: () => { pack.hidden = !pack.hidden } }),
      el('button', { className: 'quiet', textContent: 'Disconnect', onclick: sure(`Disconnect ${bank.name}? Its key stops working until it pairs again.`, act(() => call(`banks/${bank.id}/disconnect`, {}))) }),
      el('button', { className: 'danger', textContent: 'Disable', onclick: sure(`Disable ${bank.name}? Sathi stops on its pages until you make a new pairing code.`, act(() => call(`banks/${bank.id}/disable`, {}))) }),
      pack,
      el('button', { className: 'quiet', hidden: true, textContent: 'Save pack', onclick: act(() => call(`banks/${bank.id}/pack`, { pack: pack.value }), () => say('Pack saved.', 'note')) }))
    pack.addEventListener('input', () => { (pack.nextElementSibling as HTMLElement).hidden = false })
    list.append(row)
  }

  const name = el('input', { required: true, maxLength: 80 })
  const origin = el('input', { type: 'url', placeholder: 'https://bank.example', required: true })
  const add = el('form', { className: 'card' }, el('h2', { textContent: 'Add a bank' }),
    el('label', { textContent: 'Name' }), name,
    el('label', { textContent: 'Exact web address (https, or http for localhost)' }), origin,
    el('button', { type: 'submit', textContent: 'Add bank' }))
  add.addEventListener('submit', (event) => {
    event.preventDefault()
    void act(() => call('banks', { name: name.value, origin: origin.value }))()
  })

  app.replaceChildren(el('h1', { textContent: 'Sathi admin' }),
    el('p', { className: 'hint', textContent: 'Banks that use Sathi. A pairing code is shown once and is spent by the bank\'s server.' }),
    notice, list, add,
    el('button', { className: 'quiet', textContent: 'Sign out', onclick: async () => { await call('logout', {}); loginView() } }))
}

const start = () => void banksView()
start()
