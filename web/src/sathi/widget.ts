// The Sathi button and panel. It reads the host page only through `Host` and field ids.
import './widget.css'
import { LANGS } from '../journey.ts'
import type { Lang, Pack, Screen } from '../journey.ts'
import { el } from '../dom.ts'
import { icon } from '../icons.ts'
import { helpIntent, stepIntent } from './brain.ts'
import type { Intent } from './brain.ts'
import { perform } from './actions.ts'
import { score } from './match.ts'
import { createSession } from './session.ts'
import type { Context, Out } from './session.ts'
import { normalize } from './text.ts'
import { canListen, listen, speak, stopSpeaking } from './speech.ts'

export interface Host {
  pack: Pack
  screen(): Screen | undefined
  lang(): Lang
  values(): Record<string, string>
  setLang(lang: Lang): void
}

type State = 'ready' | 'listening' | 'speaking' | 'paused'

export function mountSathi(host: Host): { refresh(): void } {
  const t = (key: string) => host.pack.ui[key][host.lang()]
  let open = false
  let micOn = false
  let state: State = 'ready'
  let turn = 0 // Changes whenever pending speech or listening must be ignored.
  let undo: (() => void) | undefined
  let undoScreen: string | undefined
  const session = createSession(host.pack)
  let silences = 0
  let shownFor = ''
  let cancelListening = () => {}

  const fab = el('button', { type: 'button', id: 'sathi-button', className: 'sathi-fab' })
  const status = el('strong', { id: 'sathi-state' })
  const close = el('button', { type: 'button', className: 'sathi-close' }, icon('close'))
  const name = el('span', { className: 'sathi-name' })
  const languages = el('div', { className: 'sathi-languages' })
  const heard = el('p', { className: 'sathi-heard' })
  const caption = el('p', { id: 'sathi-caption', className: 'sathi-caption' })
  caption.setAttribute('aria-live', 'polite')
  const note = el('p', { id: 'sathi-note', className: 'sathi-note' })
  note.setAttribute('role', 'status')
  const fallback = el('div', { id: 'sathi-fallback', className: 'sathi-fallback', hidden: true })
  const modes = el('div', { id: 'sathi-modes', className: 'sathi-choices', hidden: true })
  const confirm = el('div', { id: 'sathi-confirm', className: 'sathi-choices', hidden: true })
  const undoButton = el('button', { type: 'button', id: 'sathi-undo', className: 'sathi-small', hidden: true })
  const mic = el('button', { type: 'button', id: 'sathi-mic', className: 'sathi-mic' }, icon('mic'))
  const input = el('input', { type: 'text', id: 'sathi-input', autocomplete: 'off', maxLength: 200 })
  const label = el('label', { htmlFor: 'sathi-input', className: 'sathi-note' })
  const send = el('button', { type: 'submit', className: 'sathi-send' }, icon('send'))
  const form = el('form', {}, label, el('div', { className: 'sathi-row' }, input, send))
  const privacy = el('p', { className: 'sathi-privacy' })
  const panel = el('section', { id: 'sathi-panel', className: 'sathi-panel', hidden: true },
    el('div', { className: 'sathi-head' }, mic, el('div', { className: 'sathi-title' }, name, status), close),
    languages, heard, caption, modes, confirm, undoButton, note, fallback, form, privacy)
  panel.setAttribute('aria-label', 'Sathi')
  document.body.append(panel, fab)

  const onOtp = () => document.activeElement?.id === 'otp'

  function setState(next: State) {
    state = next
    status.textContent = t(next)
    mic.setAttribute('aria-pressed', String(micOn))
    panel.dataset.state = next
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
    // "Listening" is shown only once the mic is open, so early words are not lost.
    setState('ready')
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
        // A pending question gets more chances, and says what it is waiting for.
        if (session.waiting) note.textContent = t('sayYesNo')
        if (++silences >= (session.waiting ? 8 : 4)) {
          micOn = false
          note.textContent = t('tapMic')
          return setState('ready')
        }
        setTimeout(() => mine === turn && hear(), 150)
      },
      () => mine === turn && setState('listening'),
    )
  }

  const context = (): Context => ({ screen: host.screen(), lang: host.lang(), values: host.values() })

  /** Shows the buttons that match where the conversation is. */
  function showChoices() {
    modes.hidden = session.mode !== null
    confirm.hidden = !session.waiting
    undoButton.hidden = !undo
  }

  async function say(out: Out) {
    // The mic is off while Sathi speaks, so it never hears itself.
    interrupt()
    const mine = turn
    clearHighlight()
    if (out.highlight) highlight(out.highlight)
    if (out.failed) fallback.hidden = false
    showChoices()
    caption.textContent = out.say
    setState('speaking')
    const spoken = await speak(out.say, host.lang())
    if (mine !== turn) return
    if (!spoken) note.textContent = t('noVoice')
    hear()
  }

  async function respond(out: Out) {
    if (!out.failed) fallback.hidden = true
    if (!out.acts) return void say(out)
    interrupt()
    const mine = turn
    const screenId = host.screen()?.id
    const reversals: (() => void)[] = []
    undo = undefined
    showChoices()
    for (const act of out.acts) {
      const reverse = perform(act)
      if (reverse === null) return void say({ say: t('cancelled') })
      if (reverse) {
        reversals.push(reverse)
        // One undo takes back everything filled so far, newest first.
        undo = () => [...reversals].reverse().forEach((r) => r())
      }
      if (!act.line) continue
      highlight(act.fieldId)
      caption.textContent = act.line
      setState('speaking')
      // The pause keeps each step visible on a device with no voice.
      await Promise.all([speak(act.line, host.lang()), new Promise((done) => setTimeout(done, 700))])
      // Closing the panel, pressing the mic or leaving the screen stops the filling.
      if (mine !== turn || host.screen()?.id !== screenId) return
    }
    // A new screen announces itself through refresh().
    if (host.screen()?.id !== screenId) return showChoices()
    const next = session.prompt(context())
    void say({ ...next, say: `${out.say} ${next.say}` })
  }

  function handle(text: string) {
    const screen = host.screen()
    if (!screen) return
    note.textContent = ''
    // Digits are hidden on the identity screen in case someone reads out an OTP.
    heard.textContent = `${t('heard')}: ${screen.id === 'ekyc' ? text.replace(/\p{N}/gu, '•') : text}`
    if (undo && score(normalize(text), host.pack.commands.undo)) return undoLast()
    respond(session.hear(text, context()))
  }

  function undoLast() {
    const reverse = undo
    undo = undefined
    reverse?.()
    void say({ say: t('undone') })
  }

  function relabel() {
    fab.replaceChildren(icon('mic'), el('span', { textContent: t('sathiName') }))
    fab.setAttribute('aria-label', t('sathiOpen'))
    close.setAttribute('aria-label', t('sathiClose'))
    mic.setAttribute('aria-label', t('mic'))
    mic.hidden = !canListen()
    name.textContent = `${t('sathiName')} · ${t('sathiRole')}`
    label.textContent = t('typeLabel')
    send.setAttribute('aria-label', t('send'))
    languages.replaceChildren(...LANGS.map((code) => {
      const button = el('button', { type: 'button', textContent: host.pack.languages[code] })
      button.setAttribute('aria-pressed', String(code === host.lang()))
      button.onclick = () => host.setLang(code)
      return button
    }))
    privacy.textContent = t('privacy')
    undoButton.textContent = t('undo')
    const buttons = (list: [string, () => void][]) =>
      list.map(([key, run]) => {
        const button = el('button', { type: 'button', className: 'sathi-small', textContent: t(key) })
        button.onclick = run
        return button
      })
    const modeChoices: [string, () => void][] = [
      ['doIt', () => respond(session.choose('do', context()))],
      ['showMe', () => respond(session.choose('guide', context()))],
    ]
    modes.replaceChildren(...buttons(modeChoices))
    confirm.replaceChildren(...buttons([
      ['yes', () => respond(session.answer(true, context()))],
      ['no', () => respond(session.answer(false, context()))],
    ]))
    const help = (make: () => Out) => () => {
      fallback.hidden = true
      void say(make())
    }
    const intent = (make: () => Intent) => help(() => {
      const { say: text, fieldId } = make()
      return { say: text, highlight: fieldId }
    })
    fallback.replaceChildren(...buttons([
      ...modeChoices,
      ['askStep', intent(() => stepIntent(host.pack, host.screen()!, host.lang(), host.values()))],
      ['askFees', help(() => ({ say: session.readTerms(context()) }))],
      ['askBank', intent(() => helpIntent(host.pack, host.lang()))],
    ]))
    status.textContent = t(state)
  }

  function setOpen(next: boolean) {
    interrupt()
    open = next
    micOn = next && canListen()
    silences = 0
    undo = undefined
    panel.hidden = !open
    fab.hidden = open
    document.body.classList.toggle('sathi-open', open)
    heard.textContent = caption.textContent = note.textContent = input.value = ''
    fallback.hidden = true
    state = 'ready'
    relabel()
    if (!open) return clearHighlight()
    close.focus()
    if (!canListen()) note.textContent = t('micUnavailable')
    const out = session.enter(context())
    void say({ ...out, say: `${t('greeting')} ${out.say}` })
  }

  fab.onclick = () => setOpen(true)
  close.onclick = () => {
    setOpen(false)
    fab.focus()
  }
  undoButton.onclick = undoLast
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
      // Undo only reaches back within the same screen.
      if (screen?.id !== undoScreen) undo = undefined
      undoScreen = screen?.id
      void say(session.enter(context()))
    },
  }
}
