// The sample sign-in. One button for the one made-up customer: no password or ID is asked, stored or sent.
import type { Lang, Pack } from './journey.ts'
import { el } from './dom.ts'
import { logo } from './site.ts'

export function loginScreen(pack: Pack, lang: Lang, idle: boolean, onDone: () => void): HTMLElement {
  const t = (key: string) => pack.ui[key][lang]
  const enter = el('button', { type: 'button', id: 'sign-in', className: 'button', textContent: t('loginButton') })
  enter.onclick = onDone
  const notice = el('p', { className: 'hint', textContent: idle ? t('idleLoggedOut') : '' })
  notice.setAttribute('role', 'status')
  return el('div', { className: 'page' }, el('div', { className: 'card login' },
    logo(), el('h1', { tabIndex: -1, textContent: t('loginTitle') }), notice,
    el('strong', { textContent: pack.bank.holder[lang] }),
    el('p', { textContent: `${t('customerId')} ${pack.bank.customerId}` }),
    enter, el('p', { className: 'hint', textContent: t('loginNote') })))
}
