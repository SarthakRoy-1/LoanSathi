// The "voice recognition" screen inside Sathi's card: consent, five sentences read aloud and repeated, and delete.
// Recordings are turned into numbers on this device and thrown away; only the numbers are kept, in this browser.
import { el } from '../dom.ts'
import type { Lang } from '../journey.ts'
import { record } from './cloud.ts'
import { phraseLang, PHRASES } from './phrases.ts'
import type { PhraseLang } from './phrases.ts'
import { WORDS } from './strings.ts'
import { keepVoices, MAX_VOICES, print, RATE, savedVoices, voiced } from './voiceMatch.ts'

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

export function voiceScreen(options: { who: string; lang: () => Lang; model: () => Promise<Embed>; read: (text: string, lang: PhraseLang) => Promise<unknown>; done: () => void }) {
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
    const rows = voices.map((_, i) => el('div', { className: 'choices' }, el('span', { textContent: w('voiceName').replace('{n}', String(i + 1)) }),
      button(w('voiceDelete'), () => (keepVoices(options.who, voices.filter((__, j) => j !== i)), home()))))
    const device = phraseLang(navigator.languages)
    const language = el('select', { ariaLabel: w('voiceLang') }, ...Object.entries(NAMES).map(([value, textContent]) => el('option', { value, textContent, selected: value === device })))
    box.replaceChildren(
      el('p', {}, el('strong', { textContent: w('voiceTitle') })),
      el('p', { textContent: w('voiceWhy') }),
      el('p', { role: 'status', textContent: message }),
      ...rows,
      ...(voices.length < MAX_VOICES ? [el('label', { textContent: w('voiceLang') }, language), el('div', { className: 'choices' }, button(w('voiceStart'), () => void enrol(language.value as PhraseLang)))] : []),
      el('div', { className: 'choices' }, button(w('close'), close)),
    )
  }

  async function enrol(lang: PhraseLang) {
    const mine = ++run
    const clips: Float32Array[] = []
    const status = el('p', { role: 'status', textContent: w('voiceWorking') })
    box.replaceChildren(status, el('div', { className: 'choices' }, button(w('close'), close)))
    let embed: Embed
    try {
      embed = await options.model()
    } catch {
      return mine === run ? home(w('voiceFail')) : undefined
    }
    const ask = (message = '') => {
      if (mine !== run) return
      const text = PHRASES[lang][clips.length]
      const note = el('p', { role: 'status', textContent: message })
      const listen = button(w('voiceListen'), () => void options.read(text, lang).catch(() => (note.textContent = w('voiceFail'))))
      const speak = button(w('voiceRecord'), async () => {
        speak.disabled = listen.disabled = true
        const recording = record(() => (note.textContent = w('voiceRecording')))
        stop = recording.cancel
        try {
          const audio = await recording.done
          if (mine !== run) return
          const speech = audio && voiced(await samplesOf(audio))
          if (!speech || speech.length < RATE) return ask(w('voiceAgain'))
          clips.push(speech)
          if (clips.length < PHRASES[lang].length) return ask()
          box.replaceChildren(el('p', { role: 'status', textContent: w('voiceWorking') }))
          const vectors = []
          for (const clip of clips) vectors.push(await embed(clip))
          if (mine !== run) return
          home(keepVoices(options.who, [...savedVoices(options.who), print(vectors)]) ? w('voiceDone') : w('voiceFail'))
        } catch {
          if (mine === run) ask(w('voiceFail'))
        }
      })
      box.replaceChildren(
        el('p', { className: 'muted', textContent: w('voiceStep').replace('{n}', String(clips.length + 1)) }),
        el('p', { className: 'phrase', lang: lang === 'od' ? 'or' : lang, textContent: text }),
        note,
        el('div', { className: 'choices' }, listen, speak, button(w('close'), close)),
      )
    }
    ask()
  }

  return { box, open: () => ((box.hidden = false), home()), close: () => !box.hidden && close() }
}
