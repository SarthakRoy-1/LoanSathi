// The Sathi button and panel. It reads the host page only through `Host` and field ids.
import './widget.css'
import type { Lang, Pack, Screen } from '../journey.ts'
import { el } from '../dom.ts'
import { feesIntent, helpIntent, stepIntent, understand } from './brain.ts'
import type { Intent } from './brain.ts'
import { guard } from './guard.ts'
import { canListen, listen, speak, stopSpeaking } from './speech.ts'

export interface Host {
  pack: Pack
  screen(): Screen | undefined
  lang(): Lang
  values(): Record<string, string>
}

type State = 'ready' | 'listening' | 'speaking' | 'paused'

export function mountSathi(host: Host): { refresh(): void } {
  const t = (key: string) => host.pack.ui[key][host.lang()]
  let open = false
  let micOn = false
  let state: State = 'ready'
  let turn = 0 // Changes whenever pending speech or listening must be ignored.
  let misses = 0
  let silences = 0
  let shownFor = ''
  let cancelListening = () => {}

  const fab = el('button', { type: 'button', id: 'sathi-button', className: 'sathi-fab' })
  const status = el('strong', { id: 'sathi-state' })
  const close = el('button', { type: 'button', className: 'sathi-small' })
  const heard = el('p', { className: 'sathi-heard' })
  const caption = el('p', { id: 'sathi-caption', className: 'sathi-caption' })
  caption.setAttribute('aria-live', 'polite')
  const note = el('p', { id: 'sathi-note', className: 'sathi-note' })
  note.setAttribute('role', 'status')
  const fallback = el('div', { id: 'sathi-fallback', className: 'sathi-fallback', hidden: true })
  const mic = el('button', { type: 'button', id: 'sathi-mic', className: 'sathi-small' })
  const input = el('input', { type: 'text', id: 'sathi-input', autocomplete: 'off', maxLength: 200 })
  const label = el('label', { htmlFor: 'sathi-input', className: 'sathi-note' })
  const send = el('button', { type: 'submit', className: 'sathi-small' })
  const form = el('form', {}, label, el('div', { className: 'sathi-row' }, input, send))
  const privacy = el('p', { className: 'sathi-privacy' })
  const panel = el('section', { id: 'sathi-panel', className: 'sathi-panel', hidden: true },
    el('div', { className: 'sathi-row' }, status, mic, close), heard, caption, note, fallback, form, privacy)
  panel.setAttribute('aria-label', 'Sathi')
  document.body.append(panel, fab)

  const onOtp = () => document.activeElement?.id === 'otp'

  function setState(next: State) {
    state = next
    status.textContent = t(next)
    mic.setAttribute('aria-pressed', String(micOn))
  }

  function clearHighlight() {
    document.querySelector('.sathi-highlight')?.classList.remove('sathi-highlight')
  }

  function highlight(id: string) {
    const control = document.getElementById(id)
    const target = control?.closest('.field') ?? control
    if (!target) return
    clearHighlight()
    target.classList.add('sathi-highlight')
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' })
  }

  function interrupt() {
    turn++
    cancelListening()
    stopSpeaking()
  }

  function hear() {
    if (!open || !micOn) return setState('ready')
    if (onOtp()) return setState('paused')
    const mine = ++turn
    let answered = false
    setState('listening')
    cancelListening = listen(
      host.lang(),
      (text) => {
        if (mine !== turn) return
        answered = true
        silences = 0
        handle(text)
      },
      (error) => {
        if (mine !== turn || answered) return
        if (error && error !== 'no-speech' && error !== 'aborted') {
          micOn = false
          note.textContent = t(error === 'not-allowed' ? 'micDenied' : 'micUnavailable')
          return setState('ready')
        }
        if (++silences >= 4) {
          micOn = false
          note.textContent = t('tapMic')
          return setState('ready')
        }
        setTimeout(() => mine === turn && hear(), 300)
      },
    )
  }

  async function say(intent: Intent) {
    // The mic is off while Sathi speaks, so it never hears itself.
    interrupt()
    const mine = turn
    const screen = host.screen()
    clearHighlight()
    if (screen) {
      const verdict = guard(screen, intent, null)
      if (verdict.kind === 'highlight') highlight(verdict.field.id)
    }
    caption.textContent = intent.say
    setState('speaking')
    const spoken = await speak(intent.say, host.lang())
    if (mine !== turn) return
    if (!spoken) note.textContent = t('noVoice')
    hear()
  }

  function handle(text: string) {
    const screen = host.screen()
    if (!screen) return
    note.textContent = ''
    // Digits are hidden on the identity screen in case someone reads out an OTP.
    heard.textContent = `${t('heard')}: ${screen.id === 'ekyc' ? text.replace(/\p{N}/gu, '•') : text}`
    const intent = understand(host.pack, screen, host.lang(), host.values(), text)
    if (intent) {
      misses = 0
      fallback.hidden = true
      return void say(intent)
    }
    const again = ++misses < 2
    fallback.hidden = again
    void say({ say: t(again ? 'repeat' : 'noMatch') })
  }

  function relabel() {
    fab.textContent = t('sathiOpen')
    close.textContent = t('sathiClose')
    mic.textContent = t('mic')
    mic.hidden = !canListen()
    label.textContent = t('typeLabel')
    send.textContent = t('send')
    privacy.textContent = t('privacy')
    const choices: [string, () => Intent][] = [
      ['askStep', () => stepIntent(host.pack, host.screen()!, host.lang(), host.values())],
      ['askFees', () => feesIntent(host.pack, host.lang(), host.values())],
      ['askBank', () => helpIntent(host.pack, host.lang())],
    ]
    fallback.replaceChildren(...choices.map(([key, make]) => {
      const button = el('button', { type: 'button', className: 'sathi-small', textContent: t(key) })
      button.onclick = () => {
        misses = 0
        void say(make())
      }
      return button
    }))
    status.textContent = t(state)
  }

  function setOpen(next: boolean) {
    interrupt()
    open = next
    micOn = next && canListen()
    misses = silences = 0
    panel.hidden = !open
    fab.hidden = open
    document.body.classList.toggle('sathi-open', open)
    heard.textContent = caption.textContent = note.textContent = input.value = ''
    fallback.hidden = true
    state = 'ready'
    relabel()
    const screen = host.screen()
    if (!open) return clearHighlight()
    close.focus()
    if (!canListen()) note.textContent = t('micUnavailable')
    if (screen) void say({ say: `${t('greeting')} ${screen.explain[host.lang()]}` })
  }

  fab.onclick = () => setOpen(true)
  close.onclick = () => {
    setOpen(false)
    fab.focus()
  }
  mic.onclick = () => {
    interrupt()
    micOn = !micOn
    silences = 0
    note.textContent = ''
    hear()
  }
  form.onsubmit = (event) => {
    event.preventDefault()
    const text = input.value.trim()
    input.value = ''
    if (text) handle(text)
  }

  // Never listen while the user is entering the OTP.
  document.addEventListener('focusin', () => {
    if (!open || !onOtp()) return
    interrupt()
    caption.textContent = t('otpWarning')
    setState('paused')
    void speak(t('otpWarning'), host.lang())
  })
  document.addEventListener('focusout', (event) => {
    if (open && (event.target as HTMLElement).id === 'otp') setTimeout(() => state === 'paused' && hear())
  })

  return {
    refresh() {
      const screen = host.screen()
      const key = `${screen?.id}:${host.lang()}`
      if (key === shownFor) return
      shownFor = key
      relabel()
      if (!open) return
      heard.textContent = note.textContent = ''
      fallback.hidden = true
      misses = 0
      void say({ say: screen ? screen.explain[host.lang()] : t('doneText') })
    },
  }
}
