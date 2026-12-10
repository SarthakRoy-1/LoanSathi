// The "voice recognition" screen inside Sathi's card: consent, a name, five sentences read aloud, and rename or delete.
// Recordings are turned into numbers on this device and thrown away; only the numbers (and the name given) are kept, in this browser.
import { el } from '../dom.ts'
import { icon } from '../icons.ts'
import type { Lang } from '../journey.ts'
import { record } from './cloud.ts'
import { phraseLang, PHRASES } from './phrases.ts'
import type { PhraseLang } from './phrases.ts'
import { WORDS } from './strings.ts'
import { cleanName, enoughSpeech, judgeWho, keepVoices, MAX_VOICES, MIN_CLIP_SECONDS, oddOne, print, RATE, removeVoice, renameVoice, savedVoices, voiced } from './voiceMatch.ts'

export type Embed = (speech: Float32Array) => Promise<Float32Array>

const NAMES: Record<PhraseLang, string> = { en: 'English', hi: 'हिन्दी', bn: 'বাংলা', mr: 'मराठी', ta: 'தமிழ்', te: 'తెలుగు', gu: 'ગુજરાતી', kn: 'ಕನ್ನಡ', ml: 'മലയാളം', pa: 'ਪੰਜਾਬੀ', od: 'ଓଡ଼ିଆ' }

/** The sound of a recording as plain samples at the rate the model expects. */
export async function samplesOf(audio: Blob): Promise<Float32Array> {
  const context = new AudioContext({ sampleRate: RATE })
  try {
    return (await context.decodeAudioData(await audio.arrayBuffer())).getChannelData(0).slice()
  } finally {
    void context.close()
  }
}

export function voiceScreen(options: { who: string; lang: () => Lang; model: () => Promise<Embed>; read: (text: string, lang: PhraseLang) => Promise<unknown>; done: () => void; saved?: () => void }) {
  const box = el('div', { className: 'voice', hidden: true })
  let run = 0
  let stop = () => {}
  const w = (name: keyof typeof WORDS) => WORDS[name][options.lang()]
  const button = (textContent: string, onclick: () => void) => {
    const b = el('button', { type: 'button', textContent })
    b.onclick = onclick
    return b
  }
  const close = () => {
    run++
    stop()
    box.hidden = true
    box.replaceChildren()
    options.done()
  }

  function home(message = '') {
    run++
    stop()
    const voices = savedVoices(options.who)
    const rows = voices.map((voice, i) => {
      const name = el('input', { type: 'text', maxLength: 30, autocomplete: 'off', value: voice.name || w('voiceName').replace('{n}', String(i + 1)), ariaLabel: w('voiceNameLabel') })
      return el('div', { className: 'choices' }, name,
        button(w('voiceSave'), () => (renameVoice(options.who, i, name.value) ? home(w('voiceRenamed')) : home(w('voiceNameNeeded')))),
        button(w('voiceDelete'), () => (removeVoice(options.who, i), home())))
    })
    const device = phraseLang(navigator.languages)
    const language = el('select', { ariaLabel: w('voiceLang') }, ...Object.entries(NAMES).map(([value, textContent]) => el('option', { value, textContent, selected: value === device })))
    box.replaceChildren(
      el('p', {}, el('strong', { textContent: w('voiceTitle') })),
      el('p', { textContent: w('voiceWhy') }),
      el('p', { role: 'status', textContent: message }),
      ...rows,
      ...(voices.length ? [el('div', { className: 'choices' }, button(w('voiceTest'), () => void test()))] : []),
      ...(voices.length < MAX_VOICES ? [el('label', { textContent: w('voiceLang') }, language), el('div', { className: 'choices' }, button(w('voiceStart'), () => askName(language.value as PhraseLang)))] : []),
      el('div', { className: 'choices' }, button(w('close'), close)),
    )
  }

  /** One try, with the answer and how close it came, so the customer can see how well this device hears them. */
  async function test() {
    const mine = ++run
    stop()
    const note = el('p', { role: 'status', textContent: w('voiceWorking') })
    box.replaceChildren(el('p', { textContent: w('voiceTestSay') }), note, el('div', { className: 'choices' }, button(w('close'), close)))
    try {
      const embed = await options.model()
      if (mine !== run) return
      const recording = record(() => (note.textContent = w('voiceRecording')), 1200)
      stop = recording.cancel
      const audio = await recording.done
      if (mine !== run) return
      const speech = audio && voiced(await samplesOf(audio))
      if (!speech || speech.length < RATE) return home(w('voiceShort'))
      const voices = savedVoices(options.who)
      const { verdict, who, score } = judgeWho(await embed(speech), voices)
      if (mine !== run) return
      const name = who?.name || w('voiceName').replace('{n}', String(voices.indexOf(who!) + 1))
      home(w(verdict === 'match' ? 'voiceIs' : 'voiceNotSure').replace('{name}', name).replace('{score}', String(Math.max(0, Math.round(score * 100)))))
    } catch {
      if (mine === run) home(w('voiceFail'))
    }
  }

  /** The name step: Sathi needs to know who is speaking. One sentence will say it. */
  function askName(lang: PhraseLang) {
    const mine = ++run
    const note = el('p', { role: 'status' })
    // Empty on purpose: the account holder's name would mislabel a second person who just presses Continue.
    const name = el('input', { type: 'text', maxLength: 30, autocomplete: 'off', autocapitalize: 'words', enterKeyHint: 'done', placeholder: w('voiceNamePlaceholder'), ariaLabel: w('voiceNameLabel') })
    const go = () => {
      const typed = cleanName(name.value)
      if (!typed) return void (note.textContent = w('voiceNameNeeded'))
      if (mine === run) void enrol(lang, typed)
    }
    // Braces matter: an "on" handler that returns false cancels the keystroke, which once made this box impossible to type in.
    name.onkeydown = (event) => {
      if (event.key === 'Enter') go()
    }
    box.replaceChildren(el('p', { textContent: w('voiceNameAsk') }), el('label', { textContent: w('voiceNameLabel') }, name), note, el('div', { className: 'choices' }, button(w('voiceContinue'), go), button(w('close'), close)))
    name.focus()
  }

  async function enrol(lang: PhraseLang, who: string) {
    const mine = ++run
    const total = PHRASES[lang].length
    // One slot per sentence, so a sentence that has to be said again is only that one.
    const clips: (Float32Array | undefined)[] = new Array(total).fill(undefined)
    const vectors: (Float32Array | undefined)[] = new Array(total).fill(undefined)
    const status = el('p', { role: 'status', textContent: w('voiceWorking') })
    box.replaceChildren(status, el('div', { className: 'choices' }, button(w('close'), close)))
    let embed: Embed
    try {
      embed = await options.model()
    } catch {
      return mine === run ? home(w('voiceFail')) : undefined
    }
    const forget = (i: number) => ((clips[i] = vectors[i] = undefined), i)
    const ask = (message = '') => {
      if (mine !== run) return
      const at = clips.findIndex((c) => !c)
      const text = PHRASES[lang][at].replace('{name}', who)
      const note = el('p', { role: 'status', textContent: message })
      const listen = button(w('voiceListen'), () => void options.read(text, lang).catch(() => (note.textContent = w('voiceFail'))))
      const speak = el('button', { type: 'button', className: 'round mic', ariaLabel: w('voiceRecord'), title: w('voiceRecord') }, icon('mic'))
      speak.onclick = async () => {
        speak.disabled = listen.disabled = true
        const recording = record(() => (speak.setAttribute('aria-pressed', 'true'), (note.textContent = w('voiceRecording'))), 1600)
        stop = recording.cancel
        try {
          const audio = await recording.done
          if (mine !== run) return
          speak.removeAttribute('aria-pressed')
          const speech = audio && voiced(await samplesOf(audio))
          if (!speech || !speech.length) return ask(w('voiceAgain'))
          if (speech.length < MIN_CLIP_SECONDS * RATE) return ask(w('voiceShort'))
          note.textContent = w('voiceWorking')
          const vector = await embed(speech)
          if (mine !== run) return
          clips[at] = speech
          vectors[at] = vector
          // A sentence very unlike the others is probably someone else or noise: only that one is asked again.
          const present = vectors.flatMap((v, i) => (v ? [i] : []))
          const odd = oddOne(present.map((i) => vectors[i]!))
          if (odd >= 0) return ask((forget(present[odd]), w('voiceOdd')))
          if (clips.some((c) => !c)) return ask()
          // All five heard, but not enough speech between them: the shortest is asked again.
          if (!enoughSpeech(clips as Float32Array[])) return ask((forget(clips.reduce((low, c, i) => (c!.length < clips[low]!.length ? i : low), 0)), w('voiceMore')))
          const kept = keepVoices(options.who, [...savedVoices(options.who), print(vectors as Float32Array[], who)])
          home(kept ? w('voiceDone') : w('voiceFail'))
          if (kept) options.saved?.()
        } catch {
          if (mine === run) ask(w('voiceFail'))
        }
      }
      box.replaceChildren(
        el('p', { className: 'muted', textContent: w('voiceStep').replace('{n}', String(at + 1)) }),
        el('p', { className: 'phrase', lang: lang === 'od' ? 'or' : lang, textContent: text }),
        note,
        el('div', { className: 'microw' }, speak),
        el('div', { className: 'choices' }, listen, button(w('close'), close)),
      )
    }
    ask()
  }

  return { box, open: () => ((box.hidden = false), home()), close: () => !box.hidden && close() }
}
