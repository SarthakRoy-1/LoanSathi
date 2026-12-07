// Sathi's button and small card on a bank's page, inside a Shadow DOM so the bank's styles and Sathi's never mix.
// It opens the pack's pages, reads figures aloud and lights up buttons. It never clicks or types on the page.
import css from './embed.css?inline'
import { LANGS, isSiteSelector } from '../journey.ts'
import type { Lang, Pack, Settings, SiteForm } from '../journey.ts'
import { el } from '../dom.ts'
import { icon } from '../icons.ts'
import { canListen, listen, speak, stopSpeaking } from '../sathi/speech.ts'
import type { Box } from './fill.ts'
import { startForm } from './forms.ts'
import type { Flow, Turn } from './forms.ts'
import { currentPage, isSecretBox, openPage, readText, recall, remember, waitFor } from './page.ts'
import { cloudListen, cloudSpeak, stopCloudSpeech, TONES, VOICED, VOICES, watchBargeIn } from './cloud.ts'
import { makeDraggable } from './drag.ts'
import type { Cloud } from './cloud.ts'
import { fill, intentReply, isSecret, keyOf, replyFor, siteAsk } from './siteVoice.ts'
import { WORDS } from './strings.ts'
import type { SiteReply } from './siteVoice.ts'

type State = 'ready' | 'listening' | 'speaking' | 'paused'

const ASIDE = /\?$|^(?:what|how|why|when|where|who|which|can|could|do|does|is|are|will|should|kya|kaise|kyun|kab|kahan|kaun|क्या|कैसे|क्यों|कब|कहाँ|कौन)(?!\p{L})/iu

export function mountSathi(pack: Pack, settings: Settings, cloud: Cloud | null = null) {
  const site = pack.site!
  let lang: Lang = settings.lang
  // What the customer is speaking: any Indian language. Hindi and English come from the pack; for the others Sathi's sentences are translated.
  let tongue: string = settings.lang
  const translations = new Map<string, string>()
  // The voice and tone a visitor picked on the bank's settings page, kept in their browser. Used only when the bank allows the choice.
  const chooses = Boolean(cloud && settings.sarvam && settings.voiceChoice)
  let voice = (() => {
    try {
      const saved = JSON.parse(localStorage.getItem('sathi-voice') ?? 'null') as { speaker?: unknown; tone?: unknown } | null
      return VOICES.some((v) => v.id === saved?.speaker) && TONES.includes(saved?.tone as string) ? (saved as { speaker: string; tone: string }) : { speaker: 'shubh', tone: 'friendly' }
    } catch {
      return { speaker: 'shubh', tone: 'friendly' }
    }
  })()
  if (chooses) {
    // The bank's own page reads this to show its "Sathi voice and tone" choice, only once Sathi is connected and the bank allowed it.
    Object.assign(window, { sathi: { voices: VOICES, tones: TONES, get: () => ({ ...voice }), set: (next: { speaker: string; tone: string }) => {
      if (!VOICES.some((v) => v.id === next?.speaker) || !TONES.includes(next?.tone)) return false
      voice = { speaker: next.speaker, tone: next.tone }
      try { localStorage.setItem('sathi-voice', JSON.stringify(voice)) } catch { /* private browsing: kept until the page closes */ }
      return true
    },
    // Plays a short sample in the given voice and tone without saving it. Resolves true when it played.
    preview: async (next: { speaker: string; tone: string }) => {
      if (!cloud || !VOICES.some((v) => v.id === next?.speaker) || !TONES.includes(next?.tone)) return false
      halt()
      const hindi = tongue === 'hi'
      try {
        await cloudSpeak(cloud, hindi ? 'नमस्ते, मैं साथी हूँ। आपकी मदद के लिए यहाँ हूँ।' : 'Hello, I am Sathi. I am here to help you with your bank.', hindi ? 'hi' : 'en', { speaker: next.speaker, tone: next.tone })
        return true
      } catch {
        return false
      }
    } } })
  }
  let open = false
  let micOn = false
  let state: State = 'ready'
  let turn = 0 // Changes whenever pending speech or listening must be ignored.
  let silences = 0
  let cancelListening = () => {}
  // The form Sathi is filling for the customer, and a counter that stops a read-back when the card is closed or interrupted.
  let flow: Flow | null = null
  let run = 0
  // Keyed mode: each part is used until it fails once, then the card carries on with browser speech and its own matching.
  let cloudVoice = Boolean(cloud && settings.sarvam)
  let cloudMind = Boolean(cloud && settings.ai)
  let ringed: HTMLElement | null = null
  const helpline = settings.helpline || pack.helpline
  const t = (key: string, words: Record<string, string> = {}) => fill(pack.ui[key]?.[lang] ?? '', words)
  const name = () => settings.name || t('sathiName')
  // The server's listening needs a recorder; browser speech needs the browser's recogniser.
  const hearsHere = () => (cloudVoice && typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)) || canListen()
  const canMic = () => settings.voice && hearsHere()

  const host = el('div', { id: 'sathi-root' })
  // Set with the CSSOM, which a bank's style-src does not block; the shadow styles read them.
  host.dataset.side = settings.buttonSide === 'left' ? 'left' : 'right'
  host.style.setProperty('--lift', `${Math.min(200, Math.max(0, Number(settings.buttonOffset) || 0))}px`)
  const root = host.attachShadow({ mode: 'open' })
  // A constructed sheet is not blocked by a bank's style-src; a <style> element would be.
  try {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(css)
    root.adoptedStyleSheets = [sheet]
  } catch {
    root.append(el('style', { textContent: css }))
  }

  const fab = el('button', { type: 'button', className: 'fab' })
  const title = el('strong', { className: 'title' })
  const status = el('span', { className: 'status', role: 'status' })
  const dot = el('span', { className: 'dot' })
  dot.setAttribute('aria-hidden', 'true')
  const close = el('button', { type: 'button', className: 'round' }, icon('close'))
  const languages = el('div', { className: 'languages' })
  const heard = el('p', { className: 'heard' })
  const caption = el('p', { className: 'caption' })
  caption.setAttribute('aria-live', 'polite')
  const note = el('p', { className: 'note' })
  const privacy = el('p', { className: 'privacy' })
  const input = el('input', { type: 'text', maxLength: 200, autocomplete: 'off' })
  const send = el('button', { type: 'submit', className: 'round' }, icon('send'))
  const mic = el('button', { type: 'button', className: 'round mic' }, icon('mic'))
  const panel = el('section', { className: 'panel', hidden: true },
    el('div', { className: 'head' }, dot, title, status, close),
    heard, caption, note,
    el('form', {}, input, send, mic), privacy)
  panel.setAttribute('role', 'dialog')
  // The box the bank's element is lit with, drawn here so the bank's own page is never changed.
  const ring = el('div', { className: 'ring', hidden: true })
  root.append(ring, panel, fab)
  if (settings.buttonDrag) makeDraggable(host, fab)

  const place = () => {
    if (!ringed || ring.hidden) return
    const box = ringed.getBoundingClientRect()
    Object.assign(ring.style, { left: `${box.left - 6}px`, top: `${box.top - 6}px`, width: `${box.width + 12}px`, height: `${box.height + 12}px` })
  }
  addEventListener('scroll', place, true)
  addEventListener('resize', place)
  function light(node: HTMLElement | null, mine = false) {
    ringed = node
    ring.hidden = !node
    ring.dataset.label = mine ? t('youTap') : ''
    if (!node) return
    node.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    place()
  }

  function setState(next: State) {
    state = next
    status.textContent = t(next)
    mic.setAttribute('aria-pressed', String(micOn))
    panel.dataset.state = next
  }
  function halt() {
    turn++
    cancelListening()
    stopSpeaking()
    stopCloudSpeech()
  }
  function interrupt() {
    run++
    halt()
  }
  const basic = (what: 'basicVoice' | 'basicMatch') => {
    if (what === 'basicVoice') cloudVoice = false
    else cloudMind = false
    note.textContent = WORDS[what][lang]
    relabel()
  }

  async function say(text: string, listenAfter = true) {
    // The mic is off while Sathi speaks, so it never hears itself.
    halt()
    const mine = turn
    const other = tongue !== 'hi' && tongue !== 'en'
    if (other && cloud && cloudMind) {
      const key = `${tongue}|${text}`
      if (!translations.has(key)) translations.set(key, await cloud.translate(text, tongue).catch(() => text))
      if (mine !== turn) return
      text = translations.get(key)!
    }
    caption.textContent = text
    if (!settings.voice) return setState('ready')
    setState('speaking')
    // The customer may talk over Sathi: its voice stops, the rest of what it was going to say is dropped, and it listens.
    let barged = false
    const stopWatching = micOn && navigator.mediaDevices?.getUserMedia !== undefined
      ? watchBargeIn(() => ((barged = true), run++, stopCloudSpeech(), stopSpeaking()))
      : () => {}
    let spoken: boolean
    if (other && !(cloud && cloudVoice && VOICED.includes(tongue))) spoken = false
    else if (cloud && cloudVoice) {
      try {
        await cloudSpeak(cloud, text, tongue, chooses ? voice : undefined)
        spoken = true
      } catch {
        if (mine !== turn) return
        basic('basicVoice')
        spoken = await speak(text, lang)
      }
    } else spoken = await speak(text, lang)
    stopWatching()
    if (barged && mine === turn) return hear()
    if (mine !== turn) return
    if (!spoken) note.textContent = t('noVoice')
    if (listenAfter) hear()
    else setState('ready')
  }

  /** Says each step of a form turn in order, lighting its box, and listens after the last. A close or a new request stops it. */
  async function play({ steps, end }: Turn) {
    const mine = ++run
    if (end) flow = null
    if (!settings.voice) {
      caption.textContent = steps.map((step) => step.say).join(' ')
      const [last] = steps.filter((step) => step.light).slice(-1)
      light(last ? await waitFor(last.light!) : null, last?.mine)
      return setState('ready')
    }
    for (const [i, step] of steps.entries()) {
      light(step.light ? await waitFor(step.light, 500) : null, step.mine)
      await say(step.say, i === steps.length - 1)
      if (mine !== run) return
    }
  }

  /** Starts asking a form's boxes, once its first box is showing. */
  async function begin(form: SiteForm) {
    const first = await waitFor(form.fields[0].selector)
    if (!first) return say(t('siteMissing'))
    flow = startForm(pack, form, () => lang, (selector) => (isSiteSelector(selector) ? (document.getElementById(selector.slice(1)) as Box | null) : null))
    await play(flow.begin())
  }

  function hear() {
    if (!open || !micOn) return setState('ready')
    if (isSecretBox(document.activeElement, site.protect)) return setState('paused')
    if (!(cloud && cloudVoice) && !canListen()) {
      micOn = false
      note.textContent = t('micUnavailable')
      return setState('ready')
    }
    const mine = ++turn
    let answered = false
    setState('ready')
    cancelListening = (cloud && cloudVoice ? (...[l, onText, onEnd, onReady = () => {}]: Parameters<typeof listen>) => cloudListen(cloud, l, onText, onEnd, onReady) : listen)(
      lang,
      (text) => {
        if (mine !== turn) return
        answered = true
        silences = 0
        void handle(text)
      },
      (error) => {
        if (mine !== turn || answered) return
        if (error === 'cloud-failed') {
          basic('basicVoice')
          return hear()
        }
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
        if (silences % 2 === 0) return void say(`${t('didNotHear')} ${t('bvHint')}`)
        setTimeout(() => mine === turn && hear(), 150)
      },
      () => mine === turn && setState('listening'),
    )
  }

  /** Does what a reply says: go to its page, then read or light what it names. */
  async function act(reply: SiteReply, arrived = false) {
    light(null)
    if (reply.kind === 'say') {
      // The bank's own wording in the customer's language, when it wrote one, is used instead of a translation.
      if (reply.native?.[tongue]) translations.set(`${tongue}|${reply.say}`, reply.native[tongue])
      return say(reply.say)
    }
    // On arriving from another page load, this page is already open, so it is not opened again.
    if (!arrived && openPage(reply.page.path, () => remember(keyOf(reply))) === 'refused') return say(t('siteMissing'))
    if (reply.kind === 'page') return say(t('siteOpen', { page: reply.page.title[lang] }))
    if (reply.kind === 'form') return begin(reply.form)
    const label = reply.item.label[lang]
    const node = await waitFor(reply.item.selector)
    if (!node) return say(t('siteMissing'))
    if (reply.kind === 'light') {
      light(node, true)
      return say(`${label}. ${t('bvYourPress')}`)
    }
    light(node)
    return say(t('siteRead', { label, value: readText(node) }))
  }

  /** The language the words were in: what the server worked out (Hinglish counts as Hindi, Benglish as Bengali), else the script. */
  const spokenIn = (text: string): string | null => cloud?.heard ?? (/\p{Script=Devanagari}/u.test(text) ? 'hi' : /[A-Za-z]/.test(text) ? 'en' : null)
  /** A customer who switches language while speaking or typing is answered in it. Only Sathi's voice and text change, never the bank's page. */
  function adapt(code: string | null) {
    if (!code || code === tongue) return
    tongue = code
    lang = code === 'hi' ? 'hi' : 'en'
    relabel()
  }

  async function handle(text: string) {
    note.textContent = ''
    if (flow) {
      adapt(spokenIn(text))
      heard.textContent = `${t('heard')}: ${isSecret(pack, text) ? text.replace(/\p{N}/gu, '•') : text}`
      // A question or a long ramble in the middle of a form: answer it if it is one the bank has answered, then ask the same question again.
      const aside = ASIDE.test(text.trim()) || text.trim().split(/\s+/).length >= 9 ? await sideAnswer(text) : null
      if (aside && flow) return play({ steps: [{ say: aside }, ...flow.repeat().steps] })
      return play(flow.hear(text))
    }
    // Words that name a secret never leave the page. Otherwise the model, if it is on, picks one of the pack's own options.
    const smart = cloud && cloudMind && !isSecret(pack, text) ? await understand(cloud, text) : null
    adapt(spokenIn(text))
    const reply = smart ?? siteAsk(pack, lang, text, helpline, currentPage(site.pages))
    // Digits are hidden when a secret was named, in case someone read out an OTP.
    heard.textContent = `${t('heard')}: ${reply?.kind === 'say' && reply.secret ? text.replace(/\p{N}/gu, '•') : text}`
    await act(reply ?? { kind: 'say', say: `${t('noMatch')} ${t('helpline')}: ${helpline}` })
  }

  /** The bank's own answer to a side question (a Q&A answer, what Sathi can do, the helpline), or null when the words are not one. */
  async function sideAnswer(text: string): Promise<string | null> {
    if (isSecret(pack, text)) return null
    const reply = (cloud && cloudMind ? await understand(cloud, text) : null) ?? siteAsk(pack, lang, text, helpline)
    return reply?.kind === 'say' && !reply.secret ? reply.say : null
  }

  /** The model's choice, or null when it is unsure or cannot be asked (then the page's own matching answers). */
  async function understand(server: Cloud, text: string): Promise<SiteReply | null> {
    const mine = turn
    try {
      const intent = await server.understand(text, tongue, currentPage(site.pages) ?? '')
      return mine === turn ? intentReply(pack, lang, intent, helpline) : null
    } catch {
      basic('basicMatch')
      return null
    }
  }

  function relabel() {
    fab.replaceChildren(icon('mic'), el('span', { textContent: name() }))
    fab.setAttribute('aria-label', `${t('sathiOpen')}`)
    close.setAttribute('aria-label', t('sathiClose'))
    mic.setAttribute('aria-label', t('mic'))
    mic.hidden = !canMic()
    send.setAttribute('aria-label', t('send'))
    input.placeholder = t('typeLabel')
    input.setAttribute('aria-label', t('typeLabel'))
    title.textContent = name()
    panel.setAttribute('aria-label', name())
    privacy.textContent = [cloudVoice ? `${WORDS.sarvamNotice[lang]} ${WORDS.noSecrets[lang]}` : t('privacy'), cloudMind ? WORDS.aiNotice[lang] : ''].filter(Boolean).join(' ')
    languages.replaceChildren(...LANGS.map((code) => {
      const button = el('button', { type: 'button', textContent: pack.languages[code] })
      button.setAttribute('aria-pressed', String(code === lang))
      button.onclick = () => {
        lang = code
        tongue = code
        relabel()
        void say(t('bvHint'))
      }
      return button
    }))
    status.textContent = t(state)
  }

  function setOpen(next: boolean, greet = true) {
    interrupt()
    // Closing the card ends a form that was not confirmed: every box goes back as it was.
    flow?.cancel()
    flow = null
    open = next
    micOn = next && canMic()
    // A new visit to the card tries the server again.
    cloudVoice = Boolean(cloud && settings.sarvam)
    cloudMind = Boolean(cloud && settings.ai)
    silences = 0
    panel.hidden = !open
    fab.hidden = open
    heard.textContent = caption.textContent = note.textContent = input.value = ''
    light(null)
    state = 'ready'
    relabel()
    setState('ready')
    if (!open) return fab.focus()
    input.focus()
    if (!hearsHere() && settings.voice) note.textContent = t('micUnavailable')
    if (greet) void say(`${t('greeting')} ${t('bvHint')}`)
  }

  fab.onclick = () => setOpen(true)
  close.onclick = () => setOpen(false)
  panel.addEventListener('keydown', (event) => event.key === 'Escape' && setOpen(false))
  mic.onclick = () => {
    // A tap while Sathi talks cuts it off and listens, instead of switching the mic off.
    const cut = state === 'speaking'
    interrupt()
    micOn = cut || !micOn
    silences = 0
    note.textContent = ''
    if (micOn) return hear()
    note.textContent = t('tapMic')
    setState('ready')
  }
  panel.querySelector('form')!.onsubmit = (event) => {
    event.preventDefault()
    const text = input.value.trim()
    input.value = ''
    // Typed words carry no recording, so what the server last heard does not apply.
    if (cloud) cloud.heard = null
    if (text) void handle(text)
  }

  // Never listen while the customer enters a password or OTP.
  document.addEventListener('focusin', (event) => {
    if (!open || !isSecretBox(event.target, site.protect)) return
    interrupt()
    caption.textContent = t('otpWarning')
    setState('paused')
    if (settings.voice) void speak(t('otpWarning'), lang)
  })
  document.addEventListener('focusout', (event) => {
    if (open && isSecretBox(event.target, site.protect)) setTimeout(() => state === 'paused' && hear())
  })

  relabel()
  setState('ready')
  document.body.append(host)

  return {
    /** Carries on after a page load that Sathi itself started: opens the card and does the one thing left. */
    resume(key: string) {
      const reply = replyFor(pack, key)
      if (!reply) return
      setOpen(true, false)
      void act(reply, true)
    },
  }
}
