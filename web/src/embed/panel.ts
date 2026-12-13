// Sathi's button and small card on a bank's page, inside a Shadow DOM so the bank's styles and Sathi's never mix.
// It opens the pack's pages, reads figures aloud and lights up buttons. It never clicks or types on the page.
import css from './embed.css?inline'
import { LANGS, isSiteSelector } from '../journey.ts'
import type { Lang, Pack, Settings, SiteForm } from '../journey.ts'
import { el } from '../dom.ts'
import { icon } from '../icons.ts'
import { canListen, forVoice, isIOS, listen, primeSpeech, speak, stopSpeaking } from '../sathi/speech.ts'
import { writing } from './fill.ts'
import type { Box } from './fill.ts'
import { needsTap, service } from './fallback.ts'
import { startForm, wantsEdit } from './forms.ts'
import type { Flow, Mode, Turn } from './forms.ts'
import { history as chatHistory } from './history.ts'
import { currentPage, isSecretBox, openPage, readText, recall, remember, secretPadShowing, waitFor } from './page.ts'
import { dialogNext, outcomeOf, outcomes } from './popup.ts'
import { Busy, cloudListen, cloudSpeak, primeAudio, stopCloudSpeech, TONES, VOICED, VOICES, watchBargeIn, onVoiceLevel } from './cloud.ts'
import { makeDraggable } from './drag.ts'
import type { Cloud } from './cloud.ts'
import { helperAsk } from './helpers.ts'
import { asksRepeat, fill, formFor, helplineLine, intentReply, isPlainAsk, isSecret, keyOf, offerAnswer, replyFor, siteAsk } from './siteVoice.ts'
import { keepVoices, MAX_VOICES, nameFor, removeVoice, renameVoice, savedVoices, watcher, welcomeFor } from './voiceMatch.ts'
import type { Speaker } from './voiceMatch.ts'
import { samplesOf, voiceScreen } from './voiceUi.ts'
import type { Embed } from './voiceUi.ts'
import { cue, primeCue, tick } from './cue.ts'
import { hinglish } from './hinglish.ts'
import { FORM, greeting, GREETINGS, GUIDE, sectionLine, TOUR, WORDS } from './strings.ts'
import type { SiteReply } from './siteVoice.ts'

type State = 'ready' | 'listening' | 'speaking' | 'paused'
const SCRIPTS: [string, RegExp][] = [['bn', /\p{Script=Bengali}/u], ['hi', /\p{Script=Devanagari}/u], ['pa', /\p{Script=Gurmukhi}/u], ['gu', /\p{Script=Gujarati}/u], ['od', /\p{Script=Oriya}/u],
  ['ta', /\p{Script=Tamil}/u], ['te', /\p{Script=Telugu}/u], ['kn', /\p{Script=Kannada}/u], ['ml', /\p{Script=Malayalam}/u], ['ur', /\p{Script=Arabic}/u]]
const PLAIN_ENGLISH = /\b(?:is|are|the|everything|fine|my|i am|i want|please|what|how|don't|do not|yes it)\b/i
const CLOSING = /^(?:(?:ok(?:ay)?|okey|theek hai|thik hai|thik ache|alright|fine|good|great|ठीक है|अच्छा|ঠিক আছে|আচ্ছা|ਠੀਕ ਹੈ|thanks?|thank you(?: so much| very much)?|धन्यवाद|शुक्रिया|ধন্যবাদ|ਧੰਨਵਾਦ|bye(?: bye)?|goodbye|no thanks|that'?s all|nothing else|बस इतना ही|আর কিছু না|ठीक|चलो ठीक है|अलविदा|नमस्कार|और कुछ नहीं|ঠিক|বিদায়|আর কিছু লাগবে না|ठीक आहे|धन्यवाद|निघतो|निघते|आणखी काही नाही|ਅਲਵਿਦਾ|ਸ਼ੁਕਰੀਆ|ਹੋਰ ਕੁਝ ਨਹੀਂ|ઠીક છે|બરાબર|આભાર|આવજો|બીજું કંઈ નહીં|ଠିକ୍ ଅଛି|ଠିକ ଅଛି|ଧନ୍ୟବାଦ|ଆଉ କିଛି ନାହିଁ|சரி|நன்றி|போதும்|வேறு ஒன்றும் இல்லை|సరే|ధన్యవాదాలు|చాలు|ఇంకేమీ లేదు|ಸರಿ|ಧನ್ಯವಾದಗಳು|ಸಾಕು|ಬೇರೆ ಏನೂ ಇಲ್ಲ|ശരി|നന്ദി|മതി|വേറെ ഒന്നുമില്ല|ٹھیک ہے|شکریہ|خدا حافظ|اور کچھ نہیں)[\s,.!।]*)+$/iu
const RESUME = /^(?:(?:please|yes|ok(?:ay)?)\s+)*(?:resume|continue|carry on|aage (?:badho|badhao|chalo)|jaari rakho|जारी रखें?|आगे बढ़ो|आगे बढ़ें)[.!?।]*$/i
const START_OVER = /^(?:(?:please|ok(?:ay)?)\s+)*(?:start (?:over|again|from the (?:start|beginning))|restart|shuru se|phir se shuru(?: karo)?|शुरू से(?: करो)?|दोबारा शुरू करो)[.!?।]*$/i
const THERE = /^(?:(?:please|ok(?:ay)?|sathi)\s+)*(?:open (?:it|that)|take me there|go there|show me(?: (?:it|that|there))?|wahan le chalo|ise kholo|usse kholo|वहाँ ले चलो|वहां ले चलो|इसे खोलो|उसे खोलो)[.!?।]*$/i
/** The card is small; minimised it is only the round button (Sathi keeps talking and listening); expanded it is a tall panel on the right with the whole conversation. */
type View = 'card' | 'min' | 'max'

const ASIDE = /[?？]$|^(?:কী|কি|কেন|কিভাবে|কীভাবে|কখন|কোথায়|কোথায়|कौनसा|कितना|कितनी|কত|what|how|why|when|where|who|which|can|could|do|does|is|are|will|should|kya|kaise|kyun|kab|kahan|kaun|क्या|कैसे|क्यों|कब|कहाँ|कौन)(?!\p{L})/iu

/** What a visitor may change about Sathi on the bank's settings page. Kept in their own browser; it never changes what Sathi is allowed to do. */
export interface Prefs { speak: boolean; greet: boolean; nick: string; side: 'left' | 'right' | '' }
const PREFS_KEY = 'sathi-prefs'
const loadPrefs = (): Prefs => {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) ?? 'null') as Partial<Prefs> | null
    return { speak: p?.speak !== false, greet: p?.greet !== false, nick: typeof p?.nick === 'string' ? p.nick.slice(0, 30) : '', side: p?.side === 'left' || p?.side === 'right' ? p.side : '' }
  } catch {
    return { speak: true, greet: true, nick: '', side: '' }
  }
}

export function mountSathi(pack: Pack, settings: Settings, cloud: Cloud | null = null, who: { name: string; key: string; voiceBase?: string } | null = null) {
  const site = pack.site!
  const prefs = loadPrefs()
  const baseSide = settings.buttonSide
  const talks = () => settings.voice && prefs.speak
  const tourKey = `sathi-tour-${who?.key ?? ''}`
  const toured = () => { try { return localStorage.getItem(tourKey) === '1' } catch { return true } }
  /** The walkthrough line reached, kept until it is finished or skipped, so closing Sathi (or the page) does not lose the place. */
  const placeKey = `sathi-tour-at-${who?.key ?? ''}`
  const tourPlace = () => { try { return Number(localStorage.getItem(placeKey)) || 0 } catch { return 0 } }
  const keepPlace = (at: number) => { try { if (at) localStorage.setItem(placeKey, String(at)); else localStorage.removeItem(placeKey) } catch { /* private browsing: it starts over */ } }
  /** The line to resume from, while "resume or start over?" waits for an answer. */
  let paused = 0
  let lang: Lang = settings.lang
  // What the customer is speaking: any Indian language. Hindi and English come from the pack; for the others Sathi's sentences are translated.
  let tongue: string = settings.lang
  const translations = new Map<string, string>()
  // The voice and tone a visitor picked on the bank's settings page, kept in their browser. Used only when the bank allows the choice.
  const chooses = Boolean(cloud && settings.sarvam && settings.voiceChoice)
  let voice = (() => {
    try {
      const saved = JSON.parse(localStorage.getItem('sathi-voice') ?? 'null') as { speaker?: unknown; tone?: unknown } | null
      return VOICES.some((v) => v.id === saved?.speaker) && TONES.includes(saved?.tone as string) ? (saved as { speaker: string; tone: string }) : { speaker: 'priya', tone: 'friendly' }
    } catch {
      return { speaker: 'priya', tone: 'friendly' }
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
  let view: View = 'card'
  let micOn = false
  let state: State = 'ready'
  let turn = 0 // Changes whenever pending speech or listening must be ignored.
  let silences = 0
  let misses = 0
  let cancelListening = () => {}
  // The form Sathi is filling for the customer, and a counter that stops a read-back when the card is closed or interrupted.
  let flow: Flow | null = null
  let flowForm: SiteForm | null = null
  /** The form just filled, so a correction can still be asked for. */
  let ended: { flow: Flow; form: SiteForm; page: string } | null = null
  let run = 0
  // Keyed mode. A bank that uses the server's voice keeps it: a failed turn never hands over to the browser's own voice or listening
  // (owner's decision, 2026-12-10). Only understanding rests after several failures, and the pack's own matching answers meanwhile.
  const mind = service()
  const cloudMind = () => Boolean(cloud && settings.ai && mind.up())
  const serverSpeech = Boolean(cloud && settings.sarvam)
  // The form offered ("guide you, or fill it?"), the multi-step application being followed, and whether Sathi asked for a tap.
  let offered: SiteForm | null = null
  let chain: { page: string; mode: Mode } | null = null
  let tapped = false
  let seenPage = currentPage(site.pages)
  let ringed: HTMLElement | null = null
  /** How far up a bar fixed along the bottom of the bank's page reaches, so Sathi's button sits above it and never on top of its tabs. */
  const barHeight = () => {
    let most = 0
    for (const node of document.querySelectorAll('nav, footer, [role=navigation], [role=tablist], [class*=bottom], [class*=tabbar], [class*=nav]')) {
      if (host.contains(node)) continue
      const position = getComputedStyle(node).position
      const box = node.getBoundingClientRect()
      if ((position === 'fixed' || position === 'sticky') && box.width > innerWidth * 0.5 && box.height < innerHeight * 0.25 && box.top > innerHeight * 0.5 && box.bottom >= innerHeight - 24) most = Math.max(most, Math.round(innerHeight - box.top))
    }
    return most
  }
  // A pack may give its helpline as one text or as one per language.
  const helplineOf = (l: Lang) => settings.helpline || (typeof pack.helpline === 'string' ? pack.helpline : pack.helpline?.[l] ?? pack.helpline?.en ?? '')
  const t = (key: string, words: Record<string, string> = {}) => fill(pack.ui[key]?.[lang] ?? '', words)
  const name = () => settings.name || t('sathiName')
  // Sathi's own small labels ("You said", "You tap this") in the language being spoken, translated once per language.
  const labels = new Map<string, string>()
  const tl = (key: string) => (tongue !== 'hi' && tongue !== 'en' ? labels.get(`${tongue}|${key}`) : undefined) ?? t(key)
  const warmLabels = async () => {
    if (!cloud || !(cloudMind() || serverSpeech) || tongue === 'hi' || tongue === 'en') return
    const code = tongue
    await Promise.all(['heard', 'youTap'].map(async (key) => {
      const english = pack.ui[key]?.en
      if (!english || labels.has(`${code}|${key}`)) return
      const done = await cloud.translate(english, code).catch(() => null)
      if (done) labels.set(`${code}|${key}`, done.replace(/\s*\|\s*$/, ''))
    }))
  }
  let asking = 0
  let askedToFill = false
  /** When the customer last asked to have something filled: a pop-up opened soon after is filled without asking again. */
  let fillAskedAt = -Infinity
  /** What was talked about last, as one of the pack's own ids, so "and the current one?" or "open it" still means something. */
  let topic = ''
  // The server's listening needs a recorder; browser speech needs the browser's recogniser.
  const hearsHere = () => (serverSpeech && typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)) || canListen()
  const canMic = () => settings.voice && hearsHere()

  const host = el('div', { id: 'sathi-root' })
  // Set with the CSSOM, which a bank's style-src does not block; the shadow styles read them.
  host.dataset.side = (prefs.side || settings.buttonSide) === 'left' ? 'left' : 'right'
  const setLift = () => host.style.setProperty('--lift', `${Math.min(300, Math.max(Math.min(200, Math.max(0, Number(settings.buttonOffset) || 0)), barHeight() && barHeight() + 8))}px`)
  const root = host.attachShadow({ mode: 'open' })
  // The mic and the minimised button swell with the customer's voice (embed.css reads --voice).
  onVoiceLevel((level) => host.style.setProperty('--voice', level.toFixed(2)))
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
  const close = el('button', { type: 'button', className: 'round tiny' }, icon('close'))
  const minimise = el('button', { type: 'button', className: 'round tiny' }, icon('minimize'))
  const resize = el('button', { type: 'button', className: 'round tiny swap' }, icon('expand'))
  const log = el('div', { className: 'log' })
  const voiceButton = el('button', { type: 'button', className: 'round tiny' }, icon('voice'))
  const languages = el('div', { className: 'languages' })
  const heard = el('p', { className: 'heard' })
  const caption = el('p', { className: 'caption' })
  caption.setAttribute('aria-live', 'polite')
  const note = el('p', { className: 'note' })
  const choices = el('div', { className: 'choices' })
  // How far the walkthrough has come.
  const stepText = el('span', {})
  const bar = el('progress', {})
  const progress = el('div', { className: 'progress', hidden: true }, stepText, bar)
  const privacy = el('p', { className: 'privacy' })
  const input = el('input', { type: 'text', maxLength: 200, autocomplete: 'off' })
  const send = el('button', { type: 'submit', className: 'round' }, icon('send'))
  const mic = el('button', { type: 'button', className: 'round mic' }, icon('mic'))
  const panel = el('section', { className: 'panel', hidden: true },
    el('div', { className: 'head' }, dot, title, status, voiceButton, minimise, resize, close),
    log, heard, caption, note, progress, choices,
    el('form', {}, input, send, mic), privacy)
  panel.setAttribute('role', 'dialog')
  // The box the bank's element is lit with, drawn here so the bank's own page is never changed.
  const ring = el('div', { className: 'ring', hidden: true })
  // The walkthrough's pointer, shown beside whatever is lit while Sathi shows the customer around.
  const arrow = el('div', { className: 'arrow', hidden: true }, icon('arrow'))
  root.append(ring, panel, fab, arrow)
  if (settings.buttonDrag) makeDraggable(host, fab)

  /** What was lit when the customer opened the tall panel: their press wins over moving out of its way. */
  let expandedOver: Element | null = null
  /** The card sits at the bottom; when the lit element would be behind it, the card moves to the top, and back when it would be behind it there. */
  const keepClear = (box: DOMRect) => {
    if (panel.hidden || host.hasAttribute('data-placed')) return
    // The tall panel stays on the right; if the lit element would sit behind it, it goes back to the small card so the customer can see what is lit.
    if (view === 'max') return void (ringed !== expandedOver && box.right > innerWidth - panel.offsetWidth - 8 && setView('card'))
    const height = Math.min(panel.offsetHeight, innerHeight * 0.8)
    const lift = parseFloat(host.style.getPropertyValue('--lift')) || 0
    const hits = (top: number, bottom: number) => box.bottom > top - 8 && box.top < bottom + 8
    const low = hits(innerHeight - 16 - lift - height, innerHeight - 16 - lift)
    const high = hits(16, 16 + height)
    if (low && !high) host.setAttribute('data-top', '')
    else if (high && !low) host.removeAttribute('data-top')
  }
  /** True when the point is covered by the bank's own fixed or sticky bar, not by the element or its own wrappers. */
  const barAt = (node: HTMLElement, x: number, y: number) => {
    // Sathi's own card may be over the point too: look past it to the bank's page.
    let top: Element | null = document.elementsFromPoint?.(x, y).find((found) => found !== host) ?? null
    if (!top || node.contains(top) || top.contains(node)) return false
    // A pop-up is fixed too: what also holds the element is not a bar over it.
    for (; top && top !== document.body; top = top.parentElement) if (!top.contains(node) && /fixed|sticky/.test(getComputedStyle(top).position)) return true
    return false
  }
  /** How many pixels of the box are behind a bar, from its top edge and from its bottom edge. */
  const behind = (node: HTMLElement, box: DOMRect) => {
    const x = box.left + box.width / 2
    const height = box.height + 12
    let top = 0
    while (top < height && barAt(node, x, box.top - 6 + top)) top += 4
    let bottom = 0
    while (top + bottom < height && barAt(node, x, box.bottom + 6 - bottom)) bottom += 4
    return { top: Math.min(top, height), bottom: Math.min(bottom, height), height }
  }
  const place = () => {
    if (!ringed || ring.hidden) return
    // The bank's page may draw the element again (a new one with the same id); the ring moves to the new one.
    if (!ringed.isConnected) ringed = ringed.id ? document.getElementById(ringed.id) : null
    if (!ringed) return void (ring.hidden = arrow.hidden = true)
    const box = ringed.getBoundingClientRect()
    const own = ringed.getRootNode() === root
    // Sathi's own buttons are inside the card: the card must not move out of their way.
    if (!own) keepClear(box)
    arrow.hidden = !host.hasAttribute('data-tour')
    // A menu down the left side (not a top bar, whose next link is to the right) is pointed at from its right; anything near the top, from below; the rest, from above.
    const side = innerWidth > 600 && box.right < innerWidth * 0.3 && box.width < 320 && box.top >= 70
    const below = !side && box.top < 70
    const x = side ? box.right + 10 : box.left + box.width / 2 - 22
    const y = side ? box.top + box.height / 2 - 22 : below ? box.bottom + 10 : box.top - 54
    Object.assign(arrow.style, { left: `${Math.max(4, Math.min(innerWidth - 48, x))}px`, top: `${y}px`, transform: `rotate(${side ? 90 : below ? 180 : 0}deg)` })
    // Part of the page (absolute), so a phone scrolls the box together with the field instead of a frame later; moved by how far off it is.
    Object.assign(ring.style, { position: own ? 'fixed' : 'absolute', width: `${box.width + 12}px`, height: `${box.height + 12}px` })
    const at = ring.getBoundingClientRect()
    ring.style.left = `${(parseFloat(ring.style.left) || 0) + box.left - 6 - at.left}px`
    ring.style.top = `${(parseFloat(ring.style.top) || 0) + box.top - 6 - at.top}px`
    // Sliding under the bank's header or bottom bar: the covered part is cut off and the rest fades, rather than floating over it.
    const hid = own ? { top: 0, bottom: 0, height: 1 } : behind(ringed, box)
    ring.style.clipPath = hid.top || hid.bottom ? `inset(${hid.top || -100}px -100vmax ${hid.bottom || -100}px -100vmax)` : ''
    ring.style.opacity = String(Math.max(0, 1 - (hid.top + hid.bottom) / hid.height).toFixed(2))
  }
  addEventListener('scroll', place, true)
  addEventListener('resize', () => (setLift(), place()))
  // A smooth scroll or the page's own layout changing moves the element with no event, so the ring follows it each frame while it shows.
  let following = false
  const follow = () => {
    following = Boolean(ringed && !ring.hidden)
    if (!following) return
    place()
    requestAnimationFrame(follow)
  }
  /** What Sathi has asked the customer to press, so it can carry on once they have. */
  let awaiting: HTMLElement | null = null
  function light(node: HTMLElement | null, mine = false) {
    ringed = node
    awaiting = mine ? node : null
    ring.hidden = !node
    arrow.hidden = !node || !host.hasAttribute('data-tour')
    ring.dataset.label = mine ? tl('youTap') : ''
    // A button only the customer may press gets the one focus: the rest of the page is dulled. The ring takes no taps, so nothing is blocked.
    ring.classList.toggle('focus', mine && Boolean(node?.matches('button, a, [role=button], [type=submit], [type=button]')) && !host.hasAttribute('data-tour'))
    if (!node) return
    node.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    // A smooth scroll can be cut short (the page scrolls itself back, a hidden tab, a busy phone): if the element is still out of sight a moment later, jump to it.
    setTimeout(() => {
      if (ringed !== node) return
      const box = node.getBoundingClientRect()
      if (box.bottom < 0 || box.top > innerHeight) node.scrollIntoView({ block: 'center', behavior: 'auto' })
    }, 900)
    // On a short screen the card can still lie over the lit element: move the page so it sits just clear of the card.
    setTimeout(() => {
      if (ringed !== node || panel.hidden || view === 'max' || node.getRootNode() === root) return
      const box = node.getBoundingClientRect()
      const card = panel.getBoundingClientRect()
      if (box.bottom + 8 <= card.top || box.top - 8 >= card.bottom) return
      const cardOnTop = card.top + card.height / 2 < innerHeight / 2
      scrollBy({ top: cardOnTop ? box.top - card.bottom - 16 : box.bottom - card.top + 16, behavior: 'auto' })
    }, 1100)
    place()
    if (!following) follow()
  }

  // A press anywhere else on the bank's page means the customer is doing something else: the dimming goes, the box stays.
  document.addEventListener('pointerdown', (event) => {
    if (ringed && !event.composedPath().includes(host) && !ringed.contains(event.target as Node)) ring.classList.remove('focus')
  }, true)
  /** One short pulse for something that really happened: green when the bank says the job is done, teal when a form or a voice is ready. The words say it too. */
  function pulse(kind: 'done' | 'ready') {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const colour = kind === 'done' ? '#4ade80' : '#5eead4'
    ;(panel.hidden ? fab : panel).animate?.([{ boxShadow: `inset 0 0 0 4px ${colour}` }, { boxShadow: 'inset 0 0 0 4px transparent' }], { duration: 600, easing: 'ease-out', composite: 'add' })
  }

  /** The whole conversation, shown in the tall panel. Made with textContent only, kept in memory, and cleared when the card is closed. */
  const kept = chatHistory(who?.key ?? '', (text) => isSecret(pack, text))
  function show(who: 'me' | 'sathi', text: string, at?: number) {
    const message = el('p', { className: `msg ${who}`, textContent: text })
    if (at) message.append(el('time', { dateTime: new Date(at).toISOString(), textContent: new Date(at).toLocaleString(`${lang}-IN`, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) }))
    log.append(message)
    while (log.childElementCount > 60) log.firstElementChild!.remove()
    log.scrollTop = log.scrollHeight
  }
  function addLog(who: 'me' | 'sathi', text: string) {
    if (!text) return
    show(who, text, Date.now())
    kept.add(who, text)
  }
  for (const [from, text, at] of kept.lines()) show(from, text, at)
  // Voice recognition: only for a signed-in customer, and only with the keyed voice, which already records each request.
  const voiceBase = who?.voiceBase
  // Whenever the server listens there is a recording to judge, even while the server's voice is resting.
  const recognises = () => Boolean(voiceBase && serverSpeech)
  const passedKey = `sathi-verified-${who?.key ?? ''}`
  let loading: Promise<Embed> | null = null
  const model = () => {
    loading ??= import(/* @vite-ignore */ `${voiceBase}voice-model.js`).then((m: { load: (base: string) => Promise<Embed> }) => m.load(voiceBase!))
    loading.catch(() => (loading = null))
    return loading
  }
  const check = watcher(async (speech) => (await model())(speech), () => savedVoices(who!.key), Date.now, (before, after) => {
    keepVoices(who!.key, savedVoices(who!.key).map((p) => (String(p.vector) === String(before.vector) ? after : p)))
  })
  let checking: Promise<unknown> = Promise.resolve()
  /** Who is speaking, the name last welcomed, and the welcome still to be said. */
  let speaker: Speaker = null
  let welcomed: string | null = null
  let welcome: 'welcomeBack' | 'helloVoice' | null = null
  let stranger = false
  let doubts = 0
  /** True once the bank has already re-checked this customer in this tab. */
  const passed = () => { try { return sessionStorage.getItem(passedKey) === '1' } catch { return false } }
  function listenFor(audio: Blob) {
    if (!recognises() || !savedVoices(who!.key).length || passed()) return
    checking = samplesOf(audio).then(check).then(({ result, who: heardAs }) => {
      if (result === 'match') {
        const name = heardAs?.name ?? ''
        speaker = { name }
        welcome = welcomeFor(welcomed, name) ?? welcome
        welcomed = name
      }
      // One doubtful sentence (short, noisy) keeps the person already recognised; a second, or a clearly different voice, drops the name.
      if (result === 'match') doubts = 0
      else if (result === 'stranger' || result === 'challenge' || (result === 'unsure' && ++doubts >= 2)) (speaker = 'unsure'), (welcome = null)
      if (result === 'challenge') void challenge()
    }).catch(() => { note.textContent = WORDS.voiceFail[lang] })
  }
  /** An unknown voice: Sathi stops acting and asks the bank to check. The bank shows its own sign-in; Sathi never takes an MPIN or password. */
  async function challenge() {
    stranger = true
    flow?.cancel()
    flow = null
    light(null)
    micOn = false
    await say(WORDS.voiceStranger[lang], false)
    // A bank that can check defines window.sathiVerify, which shows its own sign-in screen and answers true.
    if ((window as unknown as { sathiVerify?: () => unknown }).sathiVerify?.() === true) {
      try { sessionStorage.setItem(passedKey, '1') } catch { /* it may be asked again */ }
    }
  }
  let changed = () => {}
  const voices = voiceScreen({
    who: who?.key ?? '', lang: () => lang, model,
    read: (text, code) => (cloud ? cloudSpeak(cloud, text, code, chooses ? voice : undefined) : Promise.reject(new Error('no voice'))),
    // The bank's settings page lists the voices; it redraws when the voice screen closes.
    done: () => (panel.classList.remove('enrolling'), changed()),
    saved: () => pulse('ready'),
  })
  choices.after(voices.box)
  const openVoices = () => {
    stopTour()
    interrupt()
    micOn = false
    setState('ready')
    clearChoices()
    light(null)
    note.textContent = ''
    panel.classList.add('enrolling')
    voices.open()
  }
  voiceButton.onclick = () => (voices.box.hidden ? openVoices() : voices.close())

  function setView(next: View) {
    view = next
    host.dataset.view = next
    panel.hidden = !open || next === 'min'
    fab.hidden = open && next !== 'min'
    resize.replaceChildren(icon(next === 'max' ? 'collapse' : 'expand'))
    relabel()
    if (next !== 'min' && open) {
      log.scrollTop = log.scrollHeight
      // Never take the cursor out of the voice screen's own box.
      if (voices.box.hidden) input.focus()
    }
  }

  /** While Sathi talks (orange mic), the words say that a tap cuts in. */
  const statusOf = (s: State) => (s === 'speaking' && canMic() ? `${t(s)} ${WORDS.tapToStop[lang]}` : t(s))
  /** Whether the customer was last told the mic is on. A quiet restart of listening says nothing. */
  let heardOn = false
  function announce(on: boolean) {
    if (on === heardOn) return
    heardOn = on
    if (settings.voice && prefs.speak) cue(on)
  }
  /** Set while Sathi has minimised itself so the form can be seen. */
  let tucked = false
  /** The customer opened the card, or is typing into it: leave it open for the rest of this form. */
  let stayOpen = false
  let typedLast = false
  /** Out of the way of the form, so the lit box can be seen. Only for someone talking to Sathi: a typist needs the card. */
  function tuck() {
    if (stayOpen || typedLast || !micOn || !talks() || view === 'min' || !voices.box.hidden) return
    tucked = true
    setView('min')
  }
  function untuck() {
    if (!tucked) return
    tucked = stayOpen = false
    if (open && view === 'min') setView('card')
  }
  function setState(next: State) {
    state = next
    if (next === 'listening') announce(true)
    else if (next !== 'ready') announce(false)
    else if (!micOn) announce(false), untuck()
    delete panel.dataset.busy
    if (!flow) host.removeAttribute('data-compact')
    host.removeAttribute('data-busy')
    clearTimeout(working)
    status.textContent = statusOf(next)
    mic.setAttribute('aria-pressed', String(micOn))
    panel.dataset.state = next
    host.dataset.state = next
    labelMic()
  }
  /** Shown at once while words are being turned into an answer, so nothing looks stuck; the next state replaces it. */
  let working = 0
  /** About 1.2 seconds is when people start to wonder and say it again: from then, a soft tick until the answer comes. */
  function think() {
    setState('ready')
    announce(false)
    host.setAttribute('data-busy', '')
    working = window.setTimeout(function still() {
      if (settings.voice && prefs.speak) tick()
      working = window.setTimeout(still, 1800)
    }, 1200)
    panel.dataset.busy = ''
    status.textContent = WORDS.thinking[lang]
  }
  /** The mic's colour follows the state (embed.css); its label says the same in words. */
  const labelMic = () => {
    const words = WORDS[state === 'listening' ? 'micListening' : state === 'speaking' ? 'micSpeaking' : 'micOff'][lang]
    mic.setAttribute('aria-label', words)
    mic.title = words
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
  /** Says that a simpler way is being used. Too many requests: cloud.ts waits out the time itself, so nothing is counted against it. */
  const basic = (what: 'basicMatch', part: { fail: () => void }, error?: unknown) => {
    if (!(error instanceof Busy)) part.fail()
    note.textContent = WORDS[error instanceof Busy ? 'busyNow' : what][lang]
  }

  /** Whoever is speaking is called by their recognised voice's name; with no voice saved, by the name typed in Sathi settings; otherwise by no name. */
  const callName = () => (prefs.greet ? nameFor(speaker, savedVoices(who?.key ?? '').length, prefs.nick) : '')
  /** True when a line holds a person's name, so the server must not keep it. */
  const holdsName = (text: string) => [who?.name.split(/\s+/)[0], prefs.nick, ...savedVoices(who?.key ?? '').map((v) => v.name)].some((n) => Boolean(n && text.includes(n)))
  /** What Sathi last said (before translation), for "can you repeat". */
  let lastSaid = ''
  /** The next thing said goes slowly ("speak slowly", "I did not understand"). Only the device voice can be slowed. */
  let slowNext = false
  /** How many things Sathi has said: tells whether something else answered meanwhile. */
  let utterances = 0
  async function say(text: string, listenAfter = true, onStart?: () => void) {
    lastSaid = text
    utterances++
    const rate = slowNext ? 0.7 : 1
    slowNext = false
    // Welcomed by the name given to the recognised voice; the rest of the sentence uses the same one.
    if (welcome) {
      text = `${WORDS[welcome][lang]} ${text}`
      welcome = null
    }
    const call = callName()
    // A line written with a name still reads naturally without one.
    text = text.replace(/\{name\}[,!]? */g, (hit) => (call ? hit.replace('{name}', call) : '')).replace(/ +\{name\}/g, call ? ` ${call}` : '').replace(/ +([,!.?।])/g, '$1').replace(/^[,!] */, '')
    // The mic is off while Sathi speaks, so it never hears itself.
    halt()
    const mine = turn
    const other = tongue !== 'hi' && tongue !== 'en'
    const personal = holdsName(text)
    // Translated by the server when the bank uses Sarvam or the language model. A failed translation is not kept, so the next reply tries again.
    if (other && cloud && (cloudMind() || serverSpeech)) {
      const key = `${tongue}|${text}`
      const done = translations.get(key) ?? (await cloud.translate(text, tongue, personal).catch(() => null))
      if (mine !== turn) return
      if (done) translations.set(key, done)
      else note.textContent = WORDS.notTranslated[lang]
      // Sarvam ends some languages (Odia) with a bar where the sentence stop is a danda.
      text = done?.replace(/\s*\|\s*$/, '।') ?? text
    }
    if (tongue === 'hi') text = hinglish(text)
    caption.textContent = text
    addLog('sathi', text)
    if (!talks()) return onStart?.(), setState('ready')
    setState('speaking')
    // The customer may talk over Sathi: its voice stops, the rest of what it was going to say is dropped, and it listens.
    let barged = false
    // Not on iOS: an open microphone there switches the phone to the quiet earpiece and Sathi cannot be heard.
    const stopWatching = micOn && !isIOS() && navigator.mediaDevices?.getUserMedia !== undefined
      ? watchBargeIn(() => ((barged = true), run++, stopCloudSpeech(), stopSpeaking()))
      : () => {}
    // iOS needs a moment after the recogniser or recorder closes before it plays at full volume again.
    if (isIOS()) {
      await new Promise((r) => setTimeout(r, 300))
      if (mine !== turn) return
    }
    // Sarvam's voice speaks 11 languages; for the others (Urdu, Nepali, Assamese ...) the device's own voice is used when it has one.
    let spoken: boolean
    if (cloud && serverSpeech && VOICED.includes(tongue)) {
      const play = () => cloudSpeak(cloud, forVoice(text, tongue), tongue, chooses ? voice : undefined, onStart, personal)
      try {
        // One quiet second try; a refusal for want of a tap or too many requests is not tried again.
        await play().catch((error) => {
          if (mine !== turn || needsTap(error) || error instanceof Busy) throw error
          return play()
        })
        spoken = true
      } catch (error) {
        if (mine !== turn) return
        onStart?.()
        if (needsTap(error)) {
          // The service is fine; the browser wants a tap before it plays. Offer one instead of switching to the basic voice.
          note.textContent = WORDS.tapToHear[lang]
          const again = el('button', { type: 'button', textContent: WORDS.tapToHearButton[lang] })
          again.onclick = () => (again.remove(), (note.textContent = ''), void play().catch(() => {}))
          choices.append(again)
        } else {
          // With no voice the words are all there is, so the card must be seen.
          untuck()
          note.textContent = WORDS[error instanceof Busy ? 'busyNow' : 'voiceDown'][lang]
        }
        // The reply is on screen; the next one tries the same voice again.
        spoken = true
      }
    } else {
      onStart?.()
      spoken = await speak(text, tongue, rate)
    }
    stopWatching()
    if (barged && mine === turn) return hear()
    if (mine !== turn) return
    if (!spoken) note.textContent = t('noVoice')
    if (listenAfter) hear()
    else setState('ready')
  }

  /** A box the bank still needs that Sathi was not asked to fill (a date of birth, a document): the first empty required one beside the button. */
  const emptyBox = (form: SiteForm) => [...(document.querySelector(form.submit)?.closest('form, .card, section, fieldset')?.querySelectorAll<HTMLInputElement>('[required], [aria-required="true"]') ?? [])]
    .find((box) => box.id && !box.value && box.getClientRects().length > 0)

  /** Says each step of a form turn in order, lighting its box, and listens after the last. A close or a new request stops it. */
  async function play({ steps, end, review }: Turn) {
    const mine = ++run
    if (end === 'cancelled') untuck()
    // Minimised for the whole of a form: each question, repeats, and the read-back. A finished form keeps the lit button in view.
    // The read-back lights each box in turn, so the card gets out of the way even if it was opened to look.
    if (review) stayOpen = false
    if (!end && flow) tuck()
    // Typing into a form: the card stays, but only as the question and the typing box, so the form can be seen.
    host.toggleAttribute('data-compact', Boolean(!end && flow && typedLast))
    if (end) stayOpen = false
    if (end) {
      if (end === 'finished') pulse('ready')
      if (end === 'finished' && flow && flowForm) {
        ended = { flow, form: flowForm, page: flowForm.page }
        chain = { page: flowForm.page, mode: flow.mode() }
        const left = emptyBox(flowForm)
        if (left) steps = [...steps, { say: GUIDE.yours[lang], light: `#${left.id}`, mine: true }]
      }
      flow = null
    }
    if (!talks()) {
      caption.textContent = steps.map((step) => step.say).join(' ')
      addLog('sathi', caption.textContent)
      const [last] = steps.filter((step) => step.light).slice(-1)
      light(last ? await waitFor(last.light!) : null, last?.mine)
      return setState('ready')
    }
    // Reading the form back: the card gets out of the way so the lit boxes can be seen. It returns with the customer's answer.
    for (const [i, step] of steps.entries()) {
      light(step.light ? await waitFor(step.light, 500) : null, step.mine)
      await say(step.say, i === steps.length - 1)
      if (mine !== run) return
    }
  }

  /** Starts on a form's boxes (filling them, or guiding), once its first box is showing. */
  async function begin(form: SiteForm, mode: Mode = 'do') {
    offered = chain = null
    clearChoices()
    const where = site.pages.find((p) => p.id === form.page)
    // A pop-up already on screen is filled where it is; opening its page again would close it.
    const showing = Boolean(form.opener && inPopup(form))
    if (!where || (!showing && openPage(where.path, () => remember(`form:${form.id}`)) === 'refused')) return say(t('siteMissing'))
    seenPage = currentPage(site.pages) ?? seenPage
    if (form.opener && !showing) {
      // The pop-up is the customer's to open: light its button and carry on when it appears.
      const button = await waitFor(form.opener)
      if (!button) return say(t('siteMissing'))
      awaited = { form, mode }
      light(button, true)
      return say(`${readText(button)}. ${t('bvYourPress')}`)
    }
    const first = await waitFor(form.fields[0].selector)
    if (!first) return say(t('siteMissing'))
    flow?.cancel()
    flowForm = form
    flow = startForm(pack, form, () => lang, (selector) => (isSiteSelector(selector) ? (document.getElementById(selector.slice(1)) as Box | null) : null), mode)
    await play(flow.begin())
  }

  /** The first box of this pop-up form, when the pop-up is on screen. */
  function inPopup(form: SiteForm): HTMLElement | null {
    const box = document.querySelector<HTMLElement>(form.fields[0].selector)
    return box?.closest('[role=dialog], dialog') && box.getClientRects().length ? box : null
  }
  /** A pop-up form the customer asked for and has yet to open; and the one already handled, so it is offered once. */
  let awaited: { form: SiteForm; mode: Mode } | null = null
  let met: HTMLElement | null = null
  const popupForm = () => (site.forms ?? []).find((f) => f.opener && inPopup(f))
  setInterval(() => {
    if (flow && flowForm?.opener && !inPopup(flowForm)) (flow = null), run++, light(null)
    if (!open || flow || paused || state === 'paused') return
    const form = popupForm()
    const box = form ? inPopup(form) : null
    if (!form || !box || box === met) return
    met = box
    const wanted = awaited?.form.id === form.id ? awaited.mode : Date.now() - fillAskedAt < 60_000 ? 'do' : null
    fillAskedAt = -Infinity
    awaited = null
    light(null)
    void (wanted ? begin(form, wanted) : offer(form))
  }, 400)

  /** "Shall I guide you, or fill it for you?", with the two answers as buttons; spoken and typed answers work too. */
  async function offer(form: SiteForm, lead = '', elsewhere = false) {
    offered = form
    showOffer(form)
    await say(`${lead} ${GUIDE[elsewhere ? 'offerApply' : 'offer'][lang]}`.trim())
  }
  function showOffer(form: SiteForm) {
    const answers = (['guide', 'do'] as const).map((mode) => {
      const pick = el('button', { type: 'button', textContent: GUIDE[mode === 'do' ? 'fillButton' : 'guideButton'][lang] })
      pick.onclick = () => (stopTour(), interrupt(), void begin(form, mode))
      return pick
    })
    choices.replaceChildren(...answers)
  }
  /** The form the customer is looking at: in an open pop-up, else the one on (or behind) this page. */
  const formHere = () => popupForm() ?? formFor(pack, currentPage(site.pages) ?? undefined)
  /** A choice named without saying "fill it" first ("platinum", "a car loan"): pick it and carry on. False when it is not one. */
  async function choice(text: string): Promise<boolean> {
    const form = offered ?? formHere()
    if (!form || isSecret(pack, text) || text.trim().split(/\s+/).length > 7 || helperAsk(text) || asksRepeat(text) || wantsEdit(text)) return false
    // Off an offer, words that name a page, figure or button keep that meaning.
    if (!offered && siteAsk(pack, lang, text, helplineOf(lang), currentPage(site.pages))) return false
    const trial = startForm(pack, form, () => lang, (selector) => (isSiteSelector(selector) ? (document.getElementById(selector.slice(1)) as Box | null) : null), 'do')
    const turn = trial.pick(text)
    if (!turn) return false
    offered = chain = null
    clearChoices()
    flow = trial
    flowForm = form
    heard.textContent = `${tl('heard')}: ${text}`
    addLog('me', text)
    await play(turn)
    return true
  }

  /** The customer moved to another page themselves (Continue, Back, a card they tapped): carry on there. Nothing is restored or pressed. */
  function moved(page: string) {
    const left = flow && flowForm ? { page: flowForm.page, mode: flow.mode() } : chain
    const next = site.forms?.find((f) => f.page === page && !f.opener)
    if (flow && flowForm?.page !== page) (flow = null), run++, light(null)
    // The steps of one application share their start: apply-loan, apply-loan-income, ...
    const journey = (id: string) => /^apply-[a-z]+/.exec(id)?.[0]
    chain = null
    const waited = tapped
    tapped = false
    if (left && journey(left.page) && journey(left.page) === journey(page)) {
      if (next) return void begin(next, left.mode)
      light(null)
      return void say(GUIDE.lastStep[lang])
    }
    if (offered && offered.page !== page) (offered = null), clearChoices()
    // However the customer got to a page with a form (a tap on the menu too), both ways of getting help are offered.
    const here = next ?? formFor(pack, page)
    if (here && !flow && !host.hasAttribute('data-tour') && state !== 'paused' && (waited || offered?.id !== here.id)) void offer(here, '', here.page !== page)
  }
  // A bank may change its address without any event (history.pushState), so the page is checked twice a second.
  setInterval(() => {
    const page = currentPage(site.pages)
    if (!page || page === seenPage) return
    seenPage = page
    if (open) moved(page)
  }, 500)
  /** The pack's buttons that are on screen now. */
  const showing = () => new Set((site.buttons ?? []).filter((b) => document.querySelector(b.selector)?.getClientRects().length).map((b) => b.selector))
  /** The customer pressed what Sathi lit: after the page has answered, point at the next button it opened, or ask what is next. */
  document.addEventListener('click', (event) => {
    const target = event.target as Element | null
    if (!open || !awaiting || !target || !(awaiting.contains(target) || (awaiting.id && target.closest(`#${CSS.escape(awaiting.id)}`)))) return
    const before = showing()
    const spokenSoFar = utterances
    light(null)
    setTimeout(() => {
      // Something else already answered (the next step of a form, a new page's offer), or a secret box has the cursor.
      if (!open || flow || state === 'paused' || secretPadShowing() || utterances !== spokenSoFar || popupForm()) return
      // A pop-up the press opened comes first: its empty box, or its button.
      const inside = dialogNext(site.protect)
      if (inside) return void pointIn(inside)
      const next = (site.buttons ?? []).find((b) => !before.has(b.selector) && showing().has(b.selector))
      const node = next ? document.querySelector<HTMLElement>(next.selector) : null
      if (!next || !node) return void say(GUIDE.after[lang])
      light(node, true)
      void say(`${next.label[lang]}. ${t('bvYourPress')}`)
    }, 1200)
  }, true)
  /** A box in the bank's pop-up that Sathi asked for: once it is filled, its button is lit. */
  let popupBox: HTMLElement | null = null
  async function pointIn(inside: NonNullable<ReturnType<typeof dialogNext>>) {
    popupBox = 'box' in inside ? inside.box : null
    light('box' in inside ? inside.box : inside.button, !('box' in inside))
    await say('box' in inside ? GUIDE.inBox[lang] : `${inside.text}. ${t('bvYourPress')}`)
  }
  // When a job ends the bank says so on screen, and Sathi says it back. Only after the customer's own press, so a passing notice is not announced.
  const seenOutcomes = new WeakSet<Element>()
  let pressedAt = 0
  document.addEventListener('click', (event) => {
    if (open && !event.composedPath().includes(host) && (event.target as Element | null)?.closest?.('button, [type=submit], a')) pressedAt = Date.now()
  }, true)
  setInterval(() => {
    for (const node of outcomes()) {
      if (seenOutcomes.has(node)) continue
      seenOutcomes.add(node)
      // The PIN may take a while after the press; the pad closing counts as a press of its own.
      if (!open || Date.now() - pressedAt > 15_000) continue
      pressedAt = 0
      light(null)
      flow = null
      if (outcomeOf(node) === 'did') pulse('done')
      void say(GUIDE[outcomeOf(node)][lang].replace('{what}', readText(node as HTMLElement).replace(/[.।]+$/, '')))
    }
  }, 300)
  // The customer fills or chooses the box Sathi is on: move to the next one.
  document.addEventListener('change', (event) => {
    if (open && popupBox && event.target === popupBox) {
      popupBox = null
      const inside = dialogNext(site.protect)
      if (inside) return void pointIn(inside)
    }
    const id = (event.target as Element | null)?.id
    if (!open || !flow || writing() || !id) return
    const next = flow.touched(`#${id}`)
    if (next) void play(next)
  }, true)

  function hear() {
    if (!open || !micOn) return setState('ready')
    if (isSecretBox(document.activeElement, site.protect) || secretPadShowing()) return setState('paused')
    const server = cloud && serverSpeech && typeof MediaRecorder !== 'undefined' ? cloud : null
    if (!server && !canListen()) {
      micOn = false
      note.textContent = t('micUnavailable')
      return setState('ready')
    }
    const mine = ++turn
    let answered = false
    setState('ready')
    cancelListening = (server ? (...[l, onText, onEnd, onReady = () => {}]: Parameters<typeof listen>) => cloudListen(server, l, onText, onEnd, onReady, (audio) => { if (mine === turn) think(); listenFor(audio) }) : listen)(
      // The server is told the language last spoken (Kannada, say), not only the page's Hindi or English.
      (server ? tongue : lang) as Lang,
      (text) => {
        if (mine !== turn) return
        answered = true
        typedLast = false
        // Opening the card was for a look; speaking again puts it out of the way again.
        stayOpen = false
        silences = 0
        void handle(text)
      },
      (error) => {
        if (mine !== turn || answered) return
        // A failure to listen is tried again with the same service, twice, then waits for a tap.
        if (error === 'cloud-failed' || error === 'cloud-busy') {
          note.textContent = WORDS[error === 'cloud-busy' ? 'busyNow' : 'hearFail'][lang]
          if (error === 'cloud-failed' && ++silences < 3) return void setTimeout(() => mine === turn && hear(), 600)
          micOn = false
          return setState('ready')
        }
        if (error && error !== 'no-speech' && error !== 'aborted') {
          micOn = false
          note.textContent = t(error === 'not-allowed' ? 'micDenied' : 'micUnavailable')
          return setState('ready')
        }
        // People pause to read the screen: the mic stays for several silences, and asks only once.
        if (++silences >= 6) {
          micOn = false
          note.textContent = t('tapMic')
          return setState('ready')
        }
        if (silences === 3) return void say(`${t('didNotHear')} ${t('bvHint')}`)
        setTimeout(() => mine === turn && hear(), 150)
      },
      () => mine === turn && setState('listening'),
    )
  }

  /** The small helpers: stop, wait, back, start again, louder, a language. None of them presses or fills anything. */
  async function helper(reply: Extract<SiteReply, { kind: 'stop' | 'wait' | 'back' | 'restart' | 'louder' | 'forget' | 'lang' }>) {
    if (reply.kind === 'stop' || reply.kind === 'wait') {
      interrupt()
      micOn = false
      light(null)
      if (reply.kind === 'wait') return say(WORDS.waiting[lang], false)
      note.textContent = t('tapMic')
      return setState('ready')
    }
    if (reply.kind === 'louder') return say(WORDS.louder[lang])
    if (reply.kind === 'forget') {
      kept.clear()
      log.replaceChildren()
      return say(WORDS.chatsCleared[lang])
    }
    if (reply.kind === 'back') {
      if (history.length < 2) return say(WORDS.noBack[lang])
      await say(WORDS.goingBack[lang], false)
      history.back()
      return hear()
    }
    if (reply.kind === 'lang') {
      tongue = reply.code
      lang = reply.code === 'hi' ? 'hi' : 'en'
      relabel()
      return say(t('bvHint'))
    }
    // Start again: the form being filled is asked from its first box, else Sathi greets again.
    clearChoices()
    if (flow && flowForm) return begin(flowForm, flow.mode())
    return say(t('bvHint'))
  }

  /** Does what a reply says: go to its page, then read or light what it names. */
  async function act(reply: SiteReply, arrived = false) {
    light(null)
    if (reply.kind === 'tour') return tour()
    // Repeating something that points at the page: the card gets out of its way.
    if (reply.kind === 'repeat') return slowNext = !!reply.slow, ringed && tuck(), say(lastSaid || t('bvHint'))
    if (reply.kind === 'ask') return say(WORDS.dontKnow[lang])
    if (reply.kind !== 'say' && !('page' in reply)) return helper(reply)
    if (reply.kind === 'say') {
      // The bank's own wording in the customer's language, when it wrote one, is used instead of a translation.
      if (reply.native?.[tongue]) translations.set(`${tongue}|${reply.say}`, reply.native[tongue])
      return say(reply.say)
    }
    // Going somewhere ends an earlier offer; "repeat" and the other helpers above leave it standing.
    offered = chain = null
    tapped = false
    topic = keyOf(reply)
    // On arriving from another page load, this page is already open, so it is not opened again.
    if (!arrived && openPage(reply.page.path, () => remember(keyOf(reply))) === 'refused') return say(t('siteMissing'))
    seenPage = currentPage(site.pages) ?? seenPage
    // However a page with a form was reached, Sathi asks how to help with it, unless the customer already said "fill it".
    if (reply.kind === 'page') {
      const form = formFor(pack, reply.page.id)
      const opening = t('siteOpen', { page: reply.page.title[lang] })
      // Asked to fill a page the pack has no form for: say so, not just "opening".
      return form ? offer(form, opening, form.page !== reply.page.id) : say(askedToFill ? `${opening} ${WORDS.noForm[lang]}` : opening)
    }
    if (reply.kind === 'form') return reply.mode ? begin(reply.form, reply.mode) : offer(reply.form, t('siteOpen', { page: reply.page.title[lang] }))
    const label = reply.item.label[lang]
    const mineAsk = asking
    const node = await waitFor(reply.item.selector)
    if (mineAsk !== asking) return
    if (!node) return say(t('siteMissing'))
    if (reply.kind === 'light') {
      light(node, true)
      // Their tap may open a form; Sathi notices and offers to help there.
      tapped = true
      return say(`${label}. ${t('bvYourPress')}`)
    }
    light(node)
    return say(t('siteRead', { label, value: readText(node) }))
  }

  /** The language the words were in: what the server worked out (Hinglish counts as Hindi, Benglish as Bengali), else the script. */
  // The script of the words is proof of the language; the speech service's guess only settles what shares a script, and English letters.
  const spokenIn = (text: string): string | null => {
    const heard = cloud?.heard ?? null
    const script = SCRIPTS.find(([, letters]) => letters.test(text))?.[0]
    if (script === 'hi') return heard && ['mr', 'ne', 'kok', 'mai', 'doi', 'brx', 'sa', 'sd', 'ks'].includes(heard) ? heard : 'hi'
    if (script === 'bn') return heard === 'as' ? 'as' : 'bn'
    if (script) return script
    if (!/[A-Za-z]/.test(text)) return heard
    return PLAIN_ENGLISH.test(text) ? 'en' : heard ?? 'en'
  }
  /** A customer who switches language while speaking or typing is answered in it. Only Sathi's voice and text change, never the bank's page. */
  function adapt(code: string | null) {
    // Halfway through a form a short answer (a name, an amount, "platinum", "yes") says nothing about the language wanted:
    // speech services often hear it as English. Only a whole sentence, or asking for the language, changes it then.
    // Words in an Indian script say which language by themselves. English letters in a form may be a name or an address: only a whole
    // English sentence changes the language then, and never while a box of words is being filled.
    const foreign = SCRIPTS.some(([, letters]) => letters.test(lastText))
    if ((flow || offered) && !foreign && (lastWords < 3 || flow?.textBox())) return
    if (!code || code === tongue) return
    tongue = code
    lang = code === 'hi' ? 'hi' : 'en'
    relabel()
  }

  let lastWords = 9
  let lastText = ''
  async function handle(text: string) {
    lastWords = text.trim().split(/\s+/).length
    lastText = text
    stopTour()
    // In the middle of a form the card stays out of the way; any other request brings it back.
    if (!flow) untuck()
    if (paused) {
      const from = paused
      paused = 0
      clearChoices()
      if (RESUME.test(text.trim())) return tour(from)
      if (START_OVER.test(text.trim())) return tour()
    }
    note.textContent = ''
    think()
    // The voice is judged before anything is read out; a slow first load does not hold up the reply for long.
    await Promise.race([checking, new Promise((r) => setTimeout(r, 2500))])
    // Already said when the voice was refused; shown again as the caption only (not also in the note), not repeated aloud.
    if (stranger) return setState('ready'), void (caption.textContent = WORDS.voiceStranger[lang])
    // Echoed at once; digits stay hidden if a secret was named, in case someone read out an OTP.
    heard.textContent = `${tl('heard')}: ${isSecret(pack, text) ? text.replace(/\p{N}/gu, '•') : text}`
    // Guiding is not a trap: asking for another page leaves it. A page of this same form ("personal loan") is not another.
    if (flow?.mode() === 'guide') {
      const other = siteAsk(pack, lang, text, helplineOf(lang))
      if (other?.kind === 'page' && formFor(pack, other.page.id)?.id !== flowForm?.id) (flow = null), run++
    }
    // "Change the amount" after a form is filled opens it again, as long as its page is still showing.
    if (!flow && ended && ended.page === currentPage(site.pages) && wantsEdit(text)) (flow = ended.flow), (flowForm = ended.form), (ended = null)
    // The answer to "guide you, or fill it?". Anything else is a new request.
    const answer = !flow && offered && !isSecret(pack, text) ? offerAnswer(pack, text) : null
    if (answer && offered) {
      const form = offered
      adapt(spokenIn(text))
      heard.textContent = `${tl('heard')}: ${text}`
      addLog('me', text)
      if (answer === 'yes') return offer(form)
      if (answer !== 'no') return begin(form, answer)
      offered = null
      clearChoices()
      return say(GUIDE.no[lang])
    }
    if (!flow && (await choice(text))) return
    if (flow) {
      adapt(spokenIn(text))
      void warmLabels()
      const said = isSecret(pack, text) ? text.replace(/\p{N}/gu, '•') : text
      heard.textContent = `${tl('heard')}: ${said}`
      addLog('me', said)
      // A question or a long ramble in the middle of a form: answer it if it is one the bank has answered, then ask the same question again.
      if (asksRepeat(text)) return play(flow.repeat())
      // A helper is never written into a box. "Go back" goes to the box before, or to the step before; "cancel" is the form's own.
      const aid = helperAsk(text)
      if (aid?.kind === 'repeat') return slowNext = true, play(flow.repeat())
      // Asked for in so many words, however short.
      if (aid?.kind === 'lang') return (lastWords = 9), (lastText = ''), adapt(aid.code), play(flow.repeat())
      if (aid?.kind === 'back') {
        const earlier = flow.back()
        if (earlier) return play(earlier)
        // The first box of a later step: the page goes back, and Sathi carries on there.
        if (flowForm && /^apply-[a-z]+-/.test(flowForm.page)) return void say(WORDS.goingBack[lang], false).then(() => (history.back(), hear()))
        return play(flow.repeat())
      }
      if (aid) return helper(aid)
      // Words that are no answer to this box may be asking for something else ("to pay through UPI"): leave the form and go there.
      const elsewhere = async () => {
        const at = flow
        const other = (cloud && cloudMind() ? await understand(cloud, text) : null) ?? siteAsk(pack, lang, text, helplineOf(lang), currentPage(site.pages))
        // Something else took over while asking: this turn is finished with.
        if (flow !== at) return true
        if (!other || other.kind === 'ask') return false
        // Something Sathi says (what it can do, the helpline): said, then the same box again.
        if (other.kind === 'say') return other.secret ? false : (await play({ steps: [{ say: other.say }, ...at!.repeat().steps] }), true)
        const goes = 'page' in other || other.kind === 'tour'
        if (other.kind === 'form' || other.kind === 'page') {
          if ((other.kind === 'form' ? other.form : formFor(pack, other.page.id))?.id === flowForm?.id) return false
        }
        // Going somewhere, or reading a figure, leaves the form; "slower" or another language does not.
        if (goes) (flow = null), run++, light(null)
        await act(other)
        return true
      }
      const many = text.trim().split(/\s+/).length
      const foreignWords = SCRIPTS.some(([, letters]) => letters.test(text))
      const waiting = flow
      // With AI on, the model says what the words mean for the box just asked: an answer, a question, or a new request.
      // A short plain answer ("Mom", "500") is taken at once.
      const box = flow.asked()
      const got = cloud && cloudMind() && box && flowForm && /\p{L}/u.test(text) && !flow.isCommand(text) && !isSecret(pack, text) && (foreignWords || many >= 3 || !flow.takes(text) || (flow.textBox() && many >= 2))
        ? await cloud.field(text, tongue, currentPage(site.pages) ?? '', flowForm.id, box).catch(() => null) : null
      if (flow !== waiting) return
      // Something new ("to pay through UPI"): leave the form and go there. Without the model, only words no box can take are checked.
      if ((got ? got.kind === 'request' || got.kind === 'other' : !flow.textBox() && !flow.isCommand(text) && !flow.takes(text) && !isSecret(pack, text) && many >= 2) && (await elsewhere())) return
      if (flow !== waiting) return
      if (got?.kind === 'question') {
        const answer = await sideAnswer(text)
        if (flow !== waiting) return
        // Their own figure ("how much is my balance?") is read off the page.
        if (!answer && (await elsewhere())) return
        return play({ steps: [{ say: answer ?? helplineLine(t('helpline'), helplineOf(lang)) }, ...flow.repeat().steps] })
      }
      // Without the model's word for it: a question or a long ramble is answered if the bank has an answer, then the box is asked again.
      if (!got && (ASIDE.test(text.trim()) || many >= 9)) {
        const aside = await sideAnswer(text)
        if (flow !== waiting) return
        if (aside) return play({ steps: [{ say: aside }, ...flow.repeat().steps] })
      }
      // A request Sathi cannot place is never written into the box.
      if (got?.kind === 'request') return play({ steps: [{ say: WORDS.miss[lang] }, ...flow.repeat().steps] })
      // A box of words takes only the answer: "the name will be Debangan" puts in the name. Without the model's reading,
      // words in another script are written in English letters.
      let typed = text
      if (flow.textBox()) {
        if (got?.kind === 'answer' && got.value) typed = got.value
        else if (got?.kind !== 'other' && foreignWords && cloud && !flow.isCommand(text) && !isSecret(pack, text)) {
          const latin = await cloud.translate(text, 'en').catch(() => null)
          if (flow !== waiting) return
          if (latin) typed = latin
        }
      }
      return play(flow.hear(typed))
    }
    // A polite goodbye or "okay": answer it, say how to come back, and get out of the way.
    if (!offered && CLOSING.test(text.trim())) {
      adapt(spokenIn(text))
      heard.textContent = `${tl('heard')}: ${text}`
      addLog('me', text)
      micOn = false
      await say(WORDS.closing[lang], false)
      if (open && view !== 'min') setView('min')
      return
    }
    // Words that name a secret never leave the page. Otherwise the model, if it is on, picks one of the pack's own options.
    const mineAsk = ++asking
    clearChoices()
    // An offer not yet answered keeps its two buttons while the customer asks something else.
    if (offered && offered.page === currentPage(site.pages)) showOffer(offered)
    // Meaning first: only a whole-sentence command or an exact page, figure or button name skips the model (saving a second or more).
    // A name inside a longer request ("show me around all services") is interpreted by the model; without it the pack's own matching answers.
    const inHiEn = spokenIn(text) === 'hi' || spokenIn(text) === 'en'
    // "Open it", "take me there": the page of what was just talked about.
    const there = THERE.test(text.trim()) ? replyFor(pack, topic) : null
    const quick = there && 'page' in there ? ({ kind: 'page', page: there.page } as const) : isPlainAsk(pack, text) ? siteAsk(pack, inHiEn && spokenIn(text) === 'hi' ? 'hi' : 'en', text, helplineOf(lang), currentPage(site.pages)) : null
    const smart = !quick && cloud && cloudMind() && !isSecret(pack, text) ? await understand(cloud, text) : null
    // A newer request came while this one was being understood: only the newest acts, so the page does not jump back and forth.
    if (mineAsk !== asking) return
    adapt(spokenIn(text))
    let reply = (there ? quick : null) ?? smart ?? siteAsk(pack, lang, text, helplineOf(lang), currentPage(site.pages))
    if ((!reply && !offered) || reply?.kind === 'ask') {
      const asked = reply?.kind === 'ask'
      // With the service failing, the bank's own listed questions are still matched by their words.
      const listed = asked ? siteAsk(pack, lang, text, helplineOf(lang), currentPage(site.pages)) : null
      reply = (isSecret(pack, text) ? null : await fromFacts(text)) ?? (listed?.kind === 'say' ? listed : asked ? { kind: 'say', say: WORDS.dontKnow[lang] } : null)
      if (mineAsk !== asking) return
    }
    // "Fill the loan form for me", however it was understood, needs no second question.
    if (reply?.kind === 'form' && offerAnswer(pack, text) === 'do') reply = { ...reply, mode: 'do' }
    askedToFill = offerAnswer(pack, text) === 'do'
    if (askedToFill) fillAskedAt = Date.now()
    // Digits are hidden when a secret was named, in case someone read out an OTP.
    void warmLabels()
    const said = reply?.kind === 'say' && reply.secret ? text.replace(/\p{N}/gu, '•') : text
    heard.textContent = `${tl('heard')}: ${said}`
    addLog('me', said)
    // The reply says to choose, so there is something to choose: the first pages as large buttons, shown while Sathi says it.
    if (!reply) showChoices()
    misses = reply ? 0 : misses + 1
    // The helpline is always on screen for something Sathi does not know; it is not read out each time.
    if (!reply) note.textContent = helplineLine(t('helpline'), helplineOf(lang))
    // Heard wrong twice running: the typing box is opened and ready. The mic stays usable.
    const toType = !reply && misses > 1 && !typedLast
    if (toType) {
      stayOpen = true
      if (open && view === 'min') setView('card')
      input.focus()
    }
    await act(reply ?? { kind: 'say', say: toType ? `${WORDS.missAgain[lang]} ${WORDS.typeIt[lang]}` : (misses > 1 ? WORDS.missAgain : WORDS.miss)[lang] })
  }

  const clearChoices = () => choices.replaceChildren()
  function showChoices() {
    choices.replaceChildren(...site.pages.slice(0, 4).map((page) => {
      const pick = el('button', { type: 'button', textContent: page.title[lang] })
      pick.onclick = () => (clearChoices(), void act({ kind: 'page', page }))
      return pick
    }))
  }

  /** The bank's own answer to a side question (a Q&A answer, what Sathi can do, the helpline), or null when the words are not one. */
  async function sideAnswer(text: string): Promise<string | null> {
    if (isSecret(pack, text)) return null
    let reply = (cloud && cloudMind() ? await understand(cloud, text) : null) ?? siteAsk(pack, lang, text, helplineOf(lang))
    if (!reply || reply.kind === 'ask') reply = await fromFacts(text)
    return reply?.kind === 'say' && !reply.secret ? reply.say : null
  }

  let earlier = ''
  /** Any other question about the bank, answered from its own facts in the customer's language; null when they do not say. */
  async function fromFacts(text: string): Promise<SiteReply | null> {
    if (!cloud || !cloudMind() || isSecret(pack, text)) return null
    const got = await cloud.answer(text, tongue, earlier).catch(() => null)
    // Kept for a follow-up such as "and for a car?"; only for this page's life.
    if (got) earlier = `${text}\n${got}`
    // Already in the customer's language, so it is not translated again.
    return got ? { kind: 'say', say: got, native: { [tongue]: got } } : null
  }

  /** The model's choice, or null when it is unsure or cannot be asked (then the page's own matching answers). */
  async function understand(server: Cloud, text: string): Promise<SiteReply | null> {
    const mine = turn
    try {
      const intent = await server.understand(text, tongue, currentPage(site.pages) ?? '', topic)
      mind.ok()
      if (mine !== turn) return null
      // The answer is put together in the language just spoken, not the one before it.
      adapt(spokenIn(text))
      return intentReply(pack, lang, intent, helplineOf(lang), currentPage(site.pages))
    } catch (error) {
      basic('basicMatch', mind, error)
      return null
    }
  }

  function relabel() {
    const wave = el('span', { className: 'wave' }, ...Array.from({ length: 5 }, () => el('i')))
    wave.setAttribute('aria-hidden', 'true')
    fab.replaceChildren(icon('mic'), wave, el('span', { className: 'label', textContent: name() }))
    fab.setAttribute('aria-label', `${t('sathiOpen')}`)
    close.setAttribute('aria-label', WORDS.close[lang])
    voiceButton.hidden = !(who?.voiceBase && cloud && settings.sarvam)
    voiceButton.setAttribute('aria-label', WORDS.voiceTitle[lang])
    voiceButton.title = WORDS.voiceTitle[lang]
    minimise.setAttribute('aria-label', WORDS.minimise[lang])
    minimise.title = WORDS.minimise[lang]
    resize.setAttribute('aria-label', view === 'max' ? WORDS.restore[lang] : WORDS.maximise[lang])
    resize.title = view === 'max' ? WORDS.restore[lang] : WORDS.maximise[lang]
    labelMic()
    mic.hidden = !canMic()
    send.setAttribute('aria-label', t('send'))
    input.placeholder = t('typeLabel')
    input.setAttribute('aria-label', t('typeLabel'))
    title.textContent = name()
    panel.setAttribute('aria-label', name())
    privacy.textContent = [serverSpeech ? `${WORDS.sarvamNotice[lang]} ${WORDS.noSecrets[lang]}` : t('privacy'), cloud && settings.ai ? WORDS.aiNotice[lang] : ''].filter(Boolean).join(' ')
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
    status.textContent = statusOf(state)
  }

  function setOpen(next: boolean, greet = true) {
    interrupt()
    // Closing the card keeps the conversation: a form half filled waits where it was, and "cancel" is what undoes it.
    tapped = false
    seenPage = currentPage(site.pages) ?? seenPage
    voices.close()
    awaited = met = null
    tucked = false
    paused = 0
    // A walkthrough left by closing keeps its place; its waiting timer must not carry it on behind a closed card.
    tourRun++
    host.removeAttribute('data-tour')
    progress.hidden = true
    open = next
    view = 'card'
    host.dataset.view = 'card'
    resize.replaceChildren(icon('expand'))
    log.scrollTop = log.scrollHeight
    // The card starts in the language the bank's page is showing.
    const pageLang = document.documentElement.lang.toLowerCase().slice(0, 2)
    if (next && (LANGS as readonly string[]).includes(pageLang)) lang = tongue = pageLang as Lang
    host.removeAttribute('data-top')
    clearChoices()
    micOn = next && canMic()
    // A new visit to the card tries the server again.
    mind.ok()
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
    // Fetched ahead of the first request, so judging it is quick.
    if (recognises() && savedVoices(who!.key).length && !passed()) void model().catch(() => {})
    if (!greet) return
    const left = tourPlace()
    if (left) return void resumeOffer(left)
    if (!toured()) return void tour()
    // Carry on where it was left: the question that was waiting, else the last thing said, and listen.
    if (flow && flowForm?.page === currentPage(site.pages)) return void play({ steps: [{ say: WORDS.carryOn[lang] }, ...flow.repeat().steps] })
    flow = null
    const ready = formHere()
    if (ready) return void offer(ready, '', ready.page !== currentPage(site.pages) && !ready.opener)
    const earlier = [...kept.lines()].reverse().find(([from]) => from === 'sathi')
    if (earlier) {
      caption.textContent = lastSaid = earlier[1]
      return hear()
    }
    // Remembered across page loads, so the next opening is worded differently.
    let last = Math.floor(Math.random() * GREETINGS.length)
    try { last = Number(localStorage.getItem('sathi-greeting') ?? last) || 0; localStorage.setItem('sathi-greeting', String((last + 1) % GREETINGS.length)) } catch { /* private browsing: picked at random */ }
    void say(greeting(last, new Date().getHours(), lang))
  }

  /** The bank's own menu headings: what it marked with data-sathi-tour, else the links of its main menu, else its pack's top pages. */
  function sections(): { text: string; node: HTMLElement | null }[] {
    const shown = (n: HTMLElement) => n.getBoundingClientRect().width > 0
    const marked = [...document.querySelectorAll<HTMLElement>('[data-sathi-tour]')].filter(shown)
    const menus = [...document.querySelectorAll<HTMLElement>('nav, [role=navigation], [role=tablist], aside')].map((menu) => {
      const seen = new Set<string>()
      return [...menu.querySelectorAll<HTMLElement>('a, button, [role=tab]')].filter((n) => {
        const title = readText(n)
        if (!shown(n) || title.length < 2 || title.length > 24 || seen.has(title) || /log ?out|sign ?out|लॉग ?आउट/i.test(title)) return false
        return Boolean(seen.add(title))
      })
    })
    const links = menus.sort((a, b) => b.length - a.length)[0] ?? []
    const heads = links.length > 2
      ? links.slice(0, 12).map((node) => ({ text: sectionLine(readText(node), lang), node }))
      : site.pages.filter((page) => !page.id.includes('-')).slice(0, 10).map((page) => ({ text: sectionLine(page.title[lang], lang), node: null }))
    return [...heads, ...marked.filter((n) => !links.includes(n)).map((node) => ({ text: node.dataset[lang === 'hi' ? 'sathiTourHi' : 'sathiTourEn'] ?? node.dataset.sathiTour ?? '', node }))]
  }

  /** A walkthrough, shown once per customer: what Sathi can do, then each part of the bank. It only speaks and lights things up. */
  let tourRun = 0
  /** Ends a running walkthrough, also when the customer simply starts using Sathi. */
  function stopTour() {
    if (!host.hasAttribute('data-tour')) return
    tourRun++
    host.removeAttribute('data-tour')
    progress.hidden = true
    clearChoices()
    light(null)
    micOn = canMic()
    try { localStorage.setItem(tourKey, '1') } catch { /* private browsing: it may show again */ }
  }
  /** "Resume, or start over?" for a walkthrough that was left part way. */
  async function resumeOffer(from: number) {
    paused = from
    const pick = (textContent: string, onclick: () => void) => {
      const b = el('button', { type: 'button', textContent })
      b.onclick = () => ((paused = 0), interrupt(), onclick())
      return b
    }
    choices.replaceChildren(
      pick(WORDS.tourResume[lang], () => void tour(from)),
      pick(WORDS.tourAgain[lang], () => void tour()),
      pick(WORDS.tourSkip[lang], () => (keepPlace(0), markToured(), clearChoices(), void say(t('bvHint')))),
    )
    await say(WORDS.tourLeft[lang])
  }
  const markToured = () => { try { localStorage.setItem(tourKey, '1') } catch { /* private browsing: it may show again */ } }
  async function tour(from = 0) {
    const mine = ++tourRun
    paused = 0
    // No microphone during the tour: nothing listens until the customer asks for it.
    micOn = false
    host.setAttribute('data-tour', '')
    const button = (textContent: string, onclick: () => void) => {
      const b = el('button', { type: 'button', textContent })
      b.onclick = onclick
      return b
    }
    const skip = () => button(WORDS.tourSkip[lang], () => (keepPlace(0), halt(), stopTour()))
    // A browser plays no sound until the customer has touched the page, so a walkthrough that opened by itself asks for one tap first.
    if (talks() && navigator.userActivation && !navigator.userActivation.hasBeenActive) {
      const start = button(WORDS.tourStart[lang], () => void tour(from))
      const call = callName()
      caption.textContent = WORDS.tourOffer[lang].replace(' {name}', call ? ` ${call}` : '')
      choices.replaceChildren(start, skip())
      return light(start)
    }
    // What each of Sathi's own lines is about, in the order of TOUR.
    const parts = [null, mic, mic, input, input, input, null, resize, resize]
    const own = TOUR.map((text, i) => ({ text: text[lang], node: (parts[i] && !parts[i].hidden ? parts[i] : null) as HTMLElement | null }))
    if (!voiceButton.hidden) own.push({ text: WORDS.tourVoice[lang], node: voiceButton })
    const steps = [...own, ...sections()].filter((step) => step.text)
    let at = 0
    const finish = (said: boolean) => {
      keepPlace(0)
      stopTour()
      if (said) void say(WORDS.tourDone[lang])
    }
    const show = async (i: number) => {
      if (mine !== tourRun || !open) return
      if (i >= steps.length) return finish(true)
      at = i
      keepPlace(i)
      progress.hidden = false
      stepText.textContent = WORDS.tourStep[lang].replace('{n}', String(i + 1)).replace('{total}', String(steps.length))
      bar.setAttribute('max', String(steps.length))
      bar.setAttribute('value', String(i + 1))
      bar.setAttribute('aria-label', stepText.textContent)
      choices.replaceChildren(button(WORDS.tourNext[lang], () => void show(i + 1)), ...(i ? [button(WORDS.tourBack[lang], () => void show(i - 1))] : []), skip())
      light(null)
      const began = Date.now()
      // The arrow appears as the voice starts, not while the sound is still being fetched.
      await say(steps[i].text, false, () => mine === tourRun && at === i && light(steps[i].node))
      // Moves on by itself once the line is said, or after time to read it when there is no voice.
      const read = Math.max(2500, steps[i].text.length * 60)
      setTimeout(() => mine === tourRun && at === i && void show(i + 1), Math.max(700, read - (Date.now() - began)))
    }
    await show(Math.min(from, steps.length - 1))
  }


  // A minimised Sathi is still open: its button brings the card back as it was, without a new greeting.
  // The first tap unlocks sound on iOS (see primeSpeech and primeAudio); clicks inside the card count, e.g. the tour's start button.
  for (const kind of ['touchend', 'click']) host.addEventListener(kind, () => (primeSpeech(), primeAudio(), primeCue()), true)
  // On a phone the keyboard covers whatever is fixed to the bottom: while a box in the card has the cursor, the card sits above it.
  const visual = window.visualViewport
  const aboveKeyboard = () => host.style.setProperty('--kb', `${visual && root.activeElement instanceof HTMLInputElement ? Math.max(0, Math.round(innerHeight - visual.height - visual.offsetTop)) : 0}px`)
  visual?.addEventListener('resize', aboveKeyboard)
  visual?.addEventListener('scroll', aboveKeyboard)
  root.addEventListener('focusout', () => setTimeout(aboveKeyboard))
  fab.onclick = () => ((stayOpen = tucked), (tucked = false), open && view === 'min' ? setView('card') : setOpen(true))
  close.onclick = () => setOpen(false)
  minimise.onclick = () => setView('min')
  resize.onclick = () => ((expandedOver = ringed), setView(view === 'max' ? 'card' : 'max'))
  panel.addEventListener('keydown', (event) => event.key === 'Escape' && setOpen(false))
  mic.onclick = () => {
    stopTour()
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
    typedLast = true
    if (text) void handle(text)
  }

  // Never listen while the customer enters a password or OTP.
  function pause() {
    interrupt()
    caption.textContent = t('otpWarning')
    setState('paused')
    if (!settings.voice) return
    if (cloud && serverSpeech) void cloudSpeak(cloud, t('otpWarning'), lang).catch(() => {})
    else void speak(t('otpWarning'), lang)
  }
  document.addEventListener('focusin', (event) => {
    if (open && isSecretBox(event.target, site.protect)) pause()
  })
  // An on-screen PIN pad takes no cursor, so it is watched for: pause while it is up, carry on when it is gone.
  let padUp = false
  setInterval(() => {
    const up = open && secretPadShowing()
    if (up === padUp) return
    padUp = up
    if (up) return pause()
    pressedAt = Date.now()
    if (open && state === 'paused' && !isSecretBox(document.activeElement, site.protect)) {
      note.textContent = caption.textContent = ''
      hear()
    }
  }, 250)
  document.addEventListener('focusout', (event) => {
    if (open && isSecretBox(event.target, site.protect)) setTimeout(() => state === 'paused' && hear())
  })

  relabel()
  setState('ready')
  document.body.append(host)
  // The bank's own bar may be drawn a moment after the script runs, and again when its page changes.
  setLift()
  setTimeout(setLift, 800)
  setTimeout(setLift, 3000)
  addEventListener('hashchange', setLift)

  // The bank's settings page reads and changes these; see sathiVoice.ts and sathiSettings.ts there.
  const api = (window as unknown as { sathi?: Record<string, unknown> })
  api.sathi = Object.assign(api.sathi ?? {}, {
    prefs: {
      get: () => ({ ...prefs }),
      set: (next: Partial<Prefs>) => {
        if (typeof next?.speak === 'boolean') prefs.speak = next.speak
        if (typeof next?.greet === 'boolean') prefs.greet = next.greet
        if (typeof next?.nick === 'string') prefs.nick = next.nick.replace(/[<>]/g, '').trim().slice(0, 30)
        if (next?.side === 'left' || next?.side === 'right' || next?.side === '') prefs.side = next.side
        try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)) } catch { /* kept until the page closes */ }
        host.dataset.side = (prefs.side || baseSide) === 'left' ? 'left' : 'right'
        if (!prefs.speak) halt()
        return true
      },
    },
    /** The voices Sathi knows on this device, for the bank's settings page. A name can be changed or a voice deleted; adding one opens Sathi's own voice screen. */
    prints: {
      available: () => recognises(),
      max: MAX_VOICES,
      /** The page's function is called whenever the voice screen closes, so a list of voices can be redrawn. */
      onChange: (fn: () => void) => { changed = fn },
      list: () => savedVoices(who?.key ?? '').map((p, i) => ({ name: p.name || WORDS.voiceName[lang].replace('{n}', String(i + 1)) })),
      rename: (index: number, next: string) => renameVoice(who?.key ?? '', index, next),
      remove: (index: number) => removeVoice(who?.key ?? '', index),
      enrol: () => {
        if (!recognises()) return false
        if (!open) setOpen(true, false)
        openVoices()
        return true
      },
    },
    /** The bank's settings page deletes the signed-in customer's kept chats with this. */
    clearChats: () => {
      kept.clear()
      log.replaceChildren()
    },
    /** The bank calls this when the customer signs out or is signed out: the conversation leaves the screen. */
    forget: () => {
      if (open) setOpen(false)
      flow = offered = chain = ended = null
      topic = lastSaid = ''
      kept.leave()
      earlier = ''
      log.replaceChildren()
      lastSaid = heard.textContent = caption.textContent = ''
      speaker = welcomed = welcome = null
      try { sessionStorage.removeItem('sathi.after') } catch { /* nothing was kept */ }
    },
    /** Plays the walkthrough again, from the settings page. */
    tour: () => { if (!open) setOpen(true, false); void tour() },
  })

  // A new customer is shown around without having to find Sathi first. Not when Sathi itself just loaded this page.
  if (!toured()) setTimeout(() => !open && !toured() && setOpen(true), 1500)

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
