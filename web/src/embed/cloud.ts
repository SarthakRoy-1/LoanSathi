// Sathi's own server, for keyed mode: record a request and turn it into text, speak a reply, and ask which of the pack's options
// a request means. The page only ever talks to Sathi's address with its page token; the keys stay on the server.
// Every call has a time limit and any error is thrown, so the panel can fall back to browser speech and its own matching.
import { tokenSource } from './token.ts'
import type { TokenSource } from './token.ts'
import { isIOS } from '../sathi/speech.ts'

export const TIMEOUT_MS = 8000
/** The server said too many requests (429). The page waits out Retry-After without asking again, and carries on with browser speech and its own matching. */
export class Busy extends Error {}
/** The languages Sarvam's voice can speak, besides Hindi and English which browsers speak too. */
/** Voices a visitor may pick when the bank allows it: Sarvam bulbul:v3 speakers, and the pace each tone means. */
export const VOICES = [
  ...['ritu', 'priya', 'neha', 'pooja', 'kavya', 'simran'].map((id) => ({ id, gender: 'female' })),
  ...['shubh', 'aditya', 'rahul', 'rohan', 'amit', 'dev'].map((id) => ({ id, gender: 'male' })),
]
export const TONES = ['calm', 'friendly', 'brisk']
export interface Voice { speaker: string; tone: string }
export const VOICED = ['en', 'hi', 'bn', 'ta', 'te', 'gu', 'kn', 'ml', 'mr', 'pa', 'od']
export type Cloud = ReturnType<typeof openCloud>

export function openCloud(base: string, token: string | TokenSource, doFetch: typeof fetch = fetch) {
  const source = typeof token === 'string' ? tokenSource(token, null) : token
  const send = async (path: string, init: RequestInit) =>
    doFetch(`${base}/api/sathi/${path}`, { ...init, headers: { ...init.headers, Authorization: `Bearer ${await source.get()}` }, signal: AbortSignal.timeout(TIMEOUT_MS) })
  let pausedUntil = 0
  const call = async (path: string, init: RequestInit) => {
    if (Date.now() < pausedUntil) throw new Busy('sathi busy')
    let response = await send(path, init)
    // An expired token: get a new one from the bank once and try again.
    if (response.status === 401 && (await source.refresh())) response = await send(path, init)
    if (response.status === 429) {
      const wait = Number(response.headers.get('Retry-After'))
      pausedUntil = Date.now() + Math.min(Number.isFinite(wait) && wait > 0 ? wait : 30, 120) * 1000
      throw new Busy('sathi busy')
    }
    if (!response.ok) throw new Error(`sathi ${path} ${response.status}`)
    return response
  }
  const json = (body: object): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  return {
    /** The language the server last heard or worked out (a short code such as "bn"), or null when it could not tell. */
    heard: null as string | null,
    async stt(audio: Blob, lang: string): Promise<string> {
      const { text, lang: said } = (await (await call(`stt?lang=${lang}`, { method: 'POST', headers: { 'Content-Type': audio.type || 'audio/webm' }, body: audio })).json()) as { text?: unknown; lang?: unknown }
      if (typeof text !== 'string') throw new Error('sathi stt answer')
      this.heard = typeof said === 'string' ? said : null
      return text
    },
    async translate(text: string, lang: string, personal = false): Promise<string> {
      const { text: out } = (await (await call('translate', json({ text, lang, ...(personal && { personal }) }))).json()) as { text?: unknown }
      if (typeof out !== 'string') throw new Error('sathi translate answer')
      return out
    },
    /** `personal` marks a line holding the customer's name, so the server does not keep its audio. */
    async tts(text: string, lang: string, voice?: Voice, personal = false): Promise<Blob> {
      return (await call('tts', json({ text, lang, ...voice, ...(personal && { personal }) }))).blob()
    },
    async field(utterance: string, lang: string, page: string, form: string, selector: string): Promise<{ kind: 'answer' | 'question' | 'request' | 'other'; value?: string }> {
      const got = (await (await call('understand', json({ utterance, lang, page, field: { form, selector } }))).json()) as { kind?: unknown; value?: unknown }
      if (got.kind === 'question') return { kind: 'question' }
      if (got.kind === 'request') return { kind: 'request' }
      if (got.kind === 'answer' && got.value === undefined) return { kind: 'answer' }
      return got.kind === 'answer' && typeof got.value === 'string' ? { kind: 'answer', value: got.value } : { kind: 'other' }
    },
    async answer(utterance: string, lang: string, previous = ''): Promise<string | null> {
      const { answer } = (await (await call('understand', json({ utterance, lang, answer: true, previous }))).json()) as { answer?: unknown }
      return typeof answer === 'string' && answer ? answer : null
    },
    async understand(utterance: string, lang: string, page: string, previous = ''): Promise<string> {
      const { intent, lang: said } = (await (await call('understand', json({ utterance, lang, page, previous }))).json()) as { intent?: unknown; lang?: unknown }
      if (typeof said === 'string') this.heard = said
      return typeof intent === 'string' ? intent : 'unknown'
    },
  }
}

/** Asks for the microphone with the browser's own echo, noise and level clean-up switched on, so room noise is filtered before Sathi hears it. */
const cleanMic = () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })

/** Follows how loud the room is when nobody speaks. loud() says whether the latest sound is clearly above that (a fan, traffic or a TV stay under it). */
/** Told how loud the customer is while being recorded, 0 to 1, so the screen can move with their voice. */
let heardAt: (level: number) => void = () => {}
export const onVoiceLevel = (told: (level: number) => void) => void (heardAt = told)

function listener(stream: MediaStream, factor: number, least: number) {
  const context = new AudioContext()
  const meter = context.createAnalyser()
  meter.fftSize = 1024
  context.createMediaStreamSource(stream).connect(meter)
  const samples = new Float32Array(meter.fftSize)
  let floor = 0.01
  // The last 0.8 s of levels, with the time each was taken: judged by time so a fast and a slow check behave the same.
  const recent: { at: number; level: number }[] = []
  return {
    /** The last level read by loud(), before any judging. */
    level: 0,
    loud() {
      meter.getFloatTimeDomainData(samples)
      const level = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length)
      this.level = level
      const now = Date.now()
      // The floor drops to a quiet moment at once and climbs only slowly, so a long noise is learnt as background but speech is not.
      floor = level < floor ? level : floor * 1.002 + 0.00002
      // Digital silence (a microphone still opening) tells nothing about the room, so it is not counted.
      if (level < 0.0005) return false
      recent.push({ at: now, level })
      while (recent[0].at < now - 800) recent.shift()
      // Speech rises and falls with every syllable and pause; a fan, traffic or a hum hardly changes. A steady stretch is the room, so the floor jumps up to it.
      // The first 0.7 s only listens, so a noise that was there from the start is not taken for the customer.
      if (now - recent[0].at < 700) return false
      const levels = recent.map((r) => r.level)
      const high = Math.max(...levels)
      if (high > 0.003 && high < Math.min(...levels) * 1.8) floor = Math.max(floor, high)
      return level > Math.max(least, floor * factor)
    },
    close: () => void context.close(),
  }
}

/** The microphone that heard the customer start talking over Sathi, handed to the next recording so not a word of the interruption is lost. */
let carried: { stream: MediaStream; at: number } | null = null
const takeCarried = () => {
  const mine = carried
  carried = null
  return mine && Date.now() - mine.at < 4000 && mine.stream.getTracks().every((t) => t.readyState === 'live') ? mine.stream : null
}

/** Records one request: stops after a pause in speaking, or after a few seconds of nothing. Resolves null when nothing was said. */
/** Ends after `quiet` ms of silence: short for a request, longer for reading a whole sentence aloud, where people pause at commas. */
export function record(onReady: () => void, quiet = 1500): { cancel: () => void; done: Promise<Blob | null> } {
  let stop = () => {}
  let cancelled = false
  const done = (async () => {
    const handed = takeCarried()
    const stream = handed ?? (await cleanMic())
    if (cancelled) return void stream.getTracks().forEach((track) => track.stop())
    const recorder = new MediaRecorder(stream, { audioBitsPerSecond: 24000 })
    const chunks: Blob[] = []
    // A quiet phone or laptop microphone still counts as speaking; steady noise is learnt as background by listener().
    const ear = listener(stream, 3, 0.012)
    return new Promise<Blob | null>((resolve) => {
      // A microphone handed over from the interruption already heard the customer start: that counts as speaking.
      let spoke = Boolean(handed)
      let lastLoud = handed ? Date.now() : 0
      const began = Date.now()
      recorder.ondataavailable = (event) => event.data.size && chunks.push(event.data)
      recorder.onstop = () => {
        clearInterval(watch)
        heardAt(0)
        stream.getTracks().forEach((track) => track.stop())
        ear.close()
        resolve(spoke && !cancelled ? new Blob(chunks, { type: recorder.mimeType }) : null)
      }
      const watch = setInterval(() => {
        const now = Date.now()
        if (ear.loud()) (spoke = true), (lastLoud = now)
        // Speech is small in raw terms (about 0.02 to 0.2); the square root lets a soft voice show too.
        heardAt(Math.min(1, Math.sqrt(Math.max(0, ear.level - 0.005) * 8)))
        if ((spoke && now - lastLoud > quiet) || (!spoke && now - began > 6000) || now - began > 12_000) stop()
      }, 100)
      stop = () => recorder.state !== 'inactive' && recorder.stop()
      recorder.start()
      onReady()
    })
  })()
  return { cancel: () => ((cancelled = true), stop()), done: done.then((blob) => blob ?? null) }
}

/** While Sathi speaks, listens for the customer starting to talk over it. Calls onSpeech once, then stops. Returns a stop function. */
export function watchBargeIn(onSpeech: () => void): () => void {
  let stopped = false
  let handOver = false
  let release = () => {}
  const stop = () => ((stopped = true), release())
  void (async () => {
    // Echo cancellation keeps Sathi's own voice from counting as the customer's; the learnt floor keeps room noise from counting either.
    const stream = await cleanMic()
    const ear = listener(stream, 3.5, 0.04)
    let loudSince = 0
    const watch = setInterval(() => {
      loudSince = ear.loud() ? loudSince || Date.now() : 0
      // The open microphone goes to the recording that follows (the rest of the sentence is still being said).
      if (loudSince && Date.now() - loudSince > 200) ((handOver = true), (carried = { stream, at: Date.now() }), setTimeout(() => takeCarried()?.getTracks().forEach((track) => track.stop()), 4000), stop(), onSpeech())
    }, 50)
    release = () => {
      clearInterval(watch)
      if (!handOver) stream.getTracks().forEach((track) => track.stop())
      ear.close()
    }
    if (stopped) release()
  })().catch(() => {})
  return stop
}

/** Listens like speech.ts `listen`: one utterance, then exactly one of onText or onEnd. A server failure ends with 'cloud-failed'. */
export function cloudListen(cloud: Cloud, lang: string, onText: (text: string) => void, onEnd: (error?: string) => void, onReady: () => void, onAudio?: (audio: Blob) => void): () => void {
  const recording = record(onReady)
  let cancelled = false
  recording.done.then(async (audio) => {
    if (cancelled) return
    if (!audio) return onEnd('no-speech')
    onAudio?.(audio)
    let text: string
    try {
      text = await cloud.stt(audio, lang)
    } catch (error) {
      return cancelled ? undefined : onEnd(error instanceof Busy ? 'cloud-busy' : 'cloud-failed')
    }
    if (cancelled) return
    if (text.trim()) onText(text)
    else onEnd('no-speech')
  }, (error: Error) => !cancelled && onEnd(error.name === 'NotAllowedError' || error.name === 'SecurityError' ? 'not-allowed' : 'start-failed'))
  return () => ((cancelled = true), recording.cancel())
}

const spoken = new Map<string, Blob>()
/** One element for all of Sathi's voice: iOS lets only an element that was started inside a tap play later, after the clip has been fetched. */
let shared: HTMLAudioElement | undefined
const player = () => (shared ??= new Audio())
let unlocked = false
// A silent 0.1 s clip (8-bit mono WAV).
const SILENCE = 'data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA=='
/** Called inside a tap: plays the silent clip on the shared element so later playback is allowed. Only needed (and only done) on iOS. */
export function primeAudio() {
  if (unlocked || playing || !isIOS()) return
  unlocked = true
  player().src = SILENCE
  player().play().catch(() => (unlocked = false))
}
let playing: { audio: HTMLAudioElement; url: string; finish: () => void } | null = null

export function stopCloudSpeech() {
  playing?.audio.pause()
  playing?.finish()
}

/** Plays the server's voice. Resolves when it has finished (or was stopped); throws when it could not be fetched or played. */
export async function cloudSpeak(cloud: Cloud, text: string, lang: string, voice?: Voice, onStart?: () => void, personal = false): Promise<void> {
  stopCloudSpeech()
  // The same sentence in the same voice is fetched once: a greeting or a repeated answer costs nothing the second time.
  const key = `${lang}|${voice?.speaker ?? ''}|${voice?.tone ?? ''}|${text}`
  let clip = spoken.get(key)
  if (!clip) {
    clip = await cloud.tts(text, lang, voice, personal)
    if (spoken.size >= 30) spoken.delete(spoken.keys().next().value!)
    spoken.set(key, clip)
  }
  const url = URL.createObjectURL(clip)
  const audio = player()
  audio.src = url
  await new Promise<void>((resolve, reject) => {
    const finish = () => {
      if (playing?.audio === audio) playing = null
      URL.revokeObjectURL(url)
      resolve()
    }
    playing = { audio, url, finish }
    audio.onended = finish
    audio.onplaying = onStart ?? null
    audio.onerror = () => (URL.revokeObjectURL(url), reject(new Error('audio')))
    // Played once, the element stays allowed; refused (iOS wants a tap), the next tap unlocks it again.
    audio.play().then(() => void (unlocked = true), (error) => {
      if ((error as Error).name === 'NotAllowedError') unlocked = false
      URL.revokeObjectURL(url)
      reject(error)
    })
  })
}
