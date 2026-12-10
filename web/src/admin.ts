// The admin site: sign in, then an app shell (sidebar and pages) for banks, settings, admins and activity.
// Text goes in with textContent only.
import './admin.css'
import { el } from './dom.ts'
import { call, why } from './adminCall.ts'
import { icon } from './adminIcons.ts'
import type { IconName } from './adminIcons.ts'
import { activityView } from './adminActivity.ts'
import { bankView } from './adminBank.ts'
import { banksView } from './adminBanks.ts'
import { adminsView } from './adminPeople.ts'
import { settingsView } from './adminSettings.ts'
import { button, errorBanner } from './adminUi.ts'
import { tabTitle } from './adminTitle.ts'

const app = document.getElementById('app')!
const NAV: { path: string; label: string; icon: IconName }[] = [
  { path: 'banks', label: 'Banks', icon: 'account_balance' }, { path: 'settings', label: 'Settings', icon: 'settings' },
  { path: 'admins', label: 'Admins', icon: 'group' }, { path: 'activity', label: 'Activity', icon: 'history' },
]
const wordmark = () => el('div', { className: 'brand' }, el('span', { className: 'brand-mark' }, icon('mic', 18)), el('span', { className: 'brand-name', textContent: 'Sathi' }), el('span', { className: 'brand-tag', textContent: 'Admin' }))

function loginView(note = '') {
  app.className = ''
  document.title = tabTitle()
  const email = el('input', { type: 'email', id: 'login-email', autocomplete: 'username', required: true, autofocus: true })
  const password = el('input', { type: 'password', id: 'login-password', autocomplete: 'current-password', required: true })
  const error = el('div', { className: 'login-error' })
  const submit = button('Sign in', 'primary wide')
  submit.type = 'submit'
  const form = el('form', { className: 'login-card' }, wordmark(),
    el('h1', { textContent: 'Sign in' }),
    el('p', { className: 'sub', textContent: 'Sathi is a voice helper that bank websites add to their pages. This is where you manage the banks it serves.' }),
    ...(note ? [el('p', { className: 'login-note', role: 'status', textContent: note })] : []),
    el('div', { className: 'field' }, el('label', { htmlFor: email.id, textContent: 'Email' }), email),
    el('div', { className: 'field' }, el('label', { htmlFor: password.id, textContent: 'Password' }), password),
    error, submit,
    el('p', { className: 'sub' }, el('a', { href: '/about', textContent: 'About Sathi' })))
  form.noValidate = true
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    error.replaceChildren()
    if (!email.value || !password.value) return void error.replaceChildren(errorBanner('Enter your email and password.'))
    submit.disabled = true
    const { status, data } = await call('login', { email: email.value, password: password.value })
    submit.disabled = false
    if (status === 200) return void start()
    error.replaceChildren(errorBanner(status === 401 ? 'Wrong email or password.' : why(data)))
  })
  app.replaceChildren(el('div', { className: 'login' }, form))
}

/** The server ends a session 15 minutes after its last call, but a person typing a long form makes none: while they are active, one light call every 5 minutes keeps it. */
function keepAlive() {
  let lastTouch = Date.now()
  let lastPing = Date.now()
  for (const name of ['pointerdown', 'keydown', 'scroll']) document.addEventListener(name, () => (lastTouch = Date.now()), { capture: true, passive: true })
  const timer = window.setInterval(() => {
    if (!app.classList.contains('app')) return window.clearInterval(timer)
    if (lastTouch > lastPing && Date.now() - lastPing > 5 * 60_000) { lastPing = Date.now(); void call('me') }
  }, 30_000)
}

function shell(me: string) {
  app.className = 'app'
  keepAlive()
  const content = el('main', { id: 'content', className: 'content', tabIndex: -1 })
  const links = NAV.map((item) => el('a', { className: 'nav-link', href: `#/${item.path}` }, icon(item.icon, 20), el('span', { textContent: item.label })))
  const toggle = el('button', { type: 'button', className: 'icon-btn menu-btn', ariaLabel: 'Menu' }, icon('menu', 24))
  toggle.setAttribute('aria-expanded', 'false')
  toggle.setAttribute('aria-controls', 'nav')
  const side = el('div', { className: 'side', id: 'nav' },
    el('nav', { ariaLabel: 'Main' }, ...links),
    el('div', { className: 'who' }, el('span', { className: 'avatar', textContent: me.charAt(0).toUpperCase() }),
      el('span', { className: 'who-email', title: me, textContent: me }),
      el('button', { type: 'button', className: 'icon-btn', ariaLabel: 'Sign out', title: 'Sign out', onclick: async () => { await call('logout', {}); loginView() } }, icon('logout', 20))))
  const setMenu = (open: boolean) => { app.classList.toggle('menu-open', open); toggle.setAttribute('aria-expanded', String(open)) }
  toggle.addEventListener('click', () => setMenu(!app.classList.contains('menu-open')))
  side.addEventListener('click', (event) => { if ((event.target as HTMLElement).closest('a')) setMenu(false) })
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && app.classList.contains('menu-open')) { setMenu(false); toggle.focus() } })

  let first = true
  const route = () => {
    const [, path = 'banks', id] = location.hash.split('/')
    const view = el('div', { className: 'view' })
    content.replaceChildren(view)
    const section = NAV.some((n) => n.path === path) ? path : 'banks'
    links.forEach((link, i) => { if (NAV[i].path === section) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current') })
    document.title = tabTitle()
    if (section === 'banks' && /^\d+$/.test(id ?? '')) void bankView(view, Number(id))
    else void ({ banks: banksView, settings: settingsView, admins: adminsView, activity: activityView })[section as 'banks'](view)
    if (!first) content.focus({ preventScroll: true })
    first = false
    window.scrollTo(0, 0)
  }
  window.onhashchange = route
  app.replaceChildren(el('a', { className: 'skip', href: '#content', onclick: (event: Event) => { event.preventDefault(); content.focus() }, textContent: 'Skip to content' }),
    el('header', { className: 'topbar' }, wordmark(), toggle), side, content)
  route()
}

async function start() {
  app.classList.remove('menu-open')
  const { status, data } = await call('admins')
  if (status === 401) return loginView()
  app.className = ''
  if (status !== 200) return void app.replaceChildren(el('div', { className: 'login' }, el('div', { className: 'login-card' }, wordmark(), errorBanner(why(data), () => void start()))))
  shell(String(data.me ?? ''))
}

window.addEventListener('sathi-signed-out', (event) => {
  window.onhashchange = null
  loginView((event as CustomEvent<string | undefined>).detail ?? 'You were signed out. Sign in again.')
})
void start()
