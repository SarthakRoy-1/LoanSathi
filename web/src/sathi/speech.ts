// Browser speech (keyless mode). TypeScript has no types for recognition, so only what is used is declared.
import type { Lang } from '../journey.ts'

export const LOCALES: Record<Lang, string> = { hi: 'hi-IN', en: 'en-IN', bn: 'bn-IN' }

interface Recognition {
  lang: string
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  abort(): void
}
type RecognitionClass = new () => Recognition

const recognitionClass = (): RecognitionClass | undefined => {
  const w = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

export const canListen = () => Boolean(recognitionClass())

/** Listens for one utterance. `onEnd` runs once, with the error code if there was one. Returns a cancel function. */
export function listen(lang: Lang, onText: (text: string) => void, onEnd: (error?: string) => void): () => void {
  const recognition = new (recognitionClass()!)()
  let error: string | undefined
  let cancelled = false
  recognition.lang = LOCALES[lang]
  recognition.onresult = (event) => {
    if (!cancelled) onText(event.results[0][0].transcript)
  }
  recognition.onerror = (event) => (error = event.error)
  recognition.onend = () => {
    if (!cancelled) onEnd(error)
  }
  try {
    recognition.start()
  } catch {
    queueMicrotask(() => onEnd('start-failed'))
  }
  return () => {
    cancelled = true
    recognition.abort()
  }
}

/** Speaks the text. Resolves false when this device has no voice for the language. */
export function speak(text: string, lang: Lang): Promise<boolean> {
  const synth = window.speechSynthesis
  if (!synth) return Promise.resolve(false)
  synth.cancel()
  const voices = synth.getVoices()
  const voice = voices.find((v) => v.lang.replace('_', '-').toLowerCase().startsWith(lang))
  if (voices.length && !voice) return Promise.resolve(false)

  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = LOCALES[lang]
    if (voice) utterance.voice = voice
    // Some browsers never fire "end", which would leave the mic off for good.
    const timer = setTimeout(() => resolve(true), 3000 + text.length * 120)
    const done = (spoken: boolean) => {
      clearTimeout(timer)
      resolve(spoken)
    }
    utterance.onend = () => done(true)
    utterance.onerror = (event) => done(event.error === 'interrupted' || event.error === 'canceled')
    synth.speak(utterance)
  })
}

export const stopSpeaking = () => window.speechSynthesis?.cancel()
