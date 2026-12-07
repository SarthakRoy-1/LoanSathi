// Sathi's own server, for keyed mode: record a request and turn it into text, speak a reply, and ask which of the pack's options
// a request means. The page only ever talks to Sathi's address with its page token; the keys stay on the server.
// Every call has a time limit and any error is thrown, so the panel can fall back to browser speech and its own matching.
import { tokenSource } from './token.ts'
import type { TokenSource } from './token.ts'

export const TIMEOUT_MS = 8000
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
  const call = async (path: string, init: RequestInit) => {
    let response = await send(path, init)
    // An expired token: get a new one from the bank once and try again.
    if (response.status === 401 && (await source.refresh())) response = await send(path, init)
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
    async translate(text: string, lang: string): Promise<string> {
      const { text: out } = (await (await call('translate', json({ text, lang }))).json()) as { text?: unknown }
      if (typeof out !== 'string') throw new Error('sathi translate answer')
      return out
    },
    async tts(text: string, lang: string, voice?: Voice): Promise<Blob> {
      return (await call('tts', json({ text, lang, ...voice }))).blob()
    },
    async understand(utterance: string, lang: string, page: string): Promise<string> {
      const { intent, lang: said } = (await (await call('understand', json({ utterance, lang, page }))).json()) as { intent?: unknown; lang?: unknown }
      if (typeof said === 'string') this.heard = said
      return typeof intent === 'string' ? intent : 'unknown'
    },
  }
}

/** Asks for the microphone with the browser's own echo, noise and level clean-up switched on, so room noise is filtered before Sathi hears it. */
const cleanMic = () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })

/** Follows how loud the room is when nobody speaks. loud() says whether the latest sound is clearly above that (a fan, traffic or a TV stay under it). */
function listener(stream: MediaStream, factor: number, least: number) {
  const context = new AudioContext()
  const meter = context.createAnalyser()
  meter.fftSize = 1024
  context.createMediaStreamSource(stream).connect(meter)
  const samples = new Float32Array(meter.fftSize)
  let floor = 0.01
  return {
    loud() {
      meter.getFloatTimeDomainData(samples)
      const level = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length)
      // The floor drops to a quiet moment at once and climbs only slowly, so a long noise is learnt as background but speech is not.
      floor = level < floor ? level : floor * 1.002 + 0.00002
      return level > Math.max(least, floor * factor)
    },
    close: () => void context.close(),
  }
}

/** Records one request: stops after a pause in speaking, or after a few seconds of nothing. Resolves null when nothing was said. */
export function record(onReady: () => void): { cancel: () => void; done: Promise<Blob | null> } {
  let stop = () => {}
  let cancelled = false
  const done = (async () => {
    const stream = await cleanMic()
    if (cancelled) return void stream.getTracks().forEach((track) => track.stop())
    const recorder = new MediaRecorder(stream, { audioBitsPerSecond: 24000 })
    const chunks: Blob[] = []
    const ear = listener(stream, 3, 0.02)
    return new Promise<Blob | null>((resolve) => {
      let spoke = false
      let lastLoud = 0
      const began = Date.now()
      recorder.ondataavailable = (event) => event.data.size && chunks.push(event.data)
      recorder.onstop = () => {
        clearInterval(watch)
        stream.getTracks().forEach((track) => track.stop())
        ear.close()
        resolve(spoke && !cancelled ? new Blob(chunks, { type: recorder.mimeType }) : null)
      }
      const watch = setInterval(() => {
        const now = Date.now()
        if (ear.loud()) (spoke = true), (lastLoud = now)
        if ((spoke && now - lastLoud > 1200) || (!spoke && now - began > 6000) || now - began > 12_000) stop()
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
  let release = () => {}
  const stop = () => ((stopped = true), release())
  void (async () => {
    // Echo cancellation keeps Sathi's own voice from counting as the customer's; the learnt floor keeps room noise from counting either.
    const stream = await cleanMic()
    const ear = listener(stream, 3.5, 0.04)
    let loudSince = 0
    const watch = setInterval(() => {
      loudSince = ear.loud() ? loudSince || Date.now() : 0
      if (loudSince && Date.now() - loudSince > 200) (stop(), onSpeech())
    }, 50)
    release = () => {
      clearInterval(watch)
      stream.getTracks().forEach((track) => track.stop())
      ear.close()
    }
    if (stopped) release()
  })().catch(() => {})
  return stop
}

/** Listens like speech.ts `listen`: one utterance, then exactly one of onText or onEnd. A server failure ends with 'cloud-failed'. */
export function cloudListen(cloud: Cloud, lang: string, onText: (text: string) => void, onEnd: (error?: string) => void, onReady: () => void): () => void {
  const recording = record(onReady)
  let cancelled = false
  recording.done.then(async (audio) => {
    if (cancelled) return
    if (!audio) return onEnd('no-speech')
    let text: string
    try {
      text = await cloud.stt(audio, lang)
    } catch {
      return cancelled ? undefined : onEnd('cloud-failed')
    }
    if (cancelled) return
    if (text.trim()) onText(text)
    else onEnd('no-speech')
  }, (error: Error) => !cancelled && onEnd(error.name === 'NotAllowedError' || error.name === 'SecurityError' ? 'not-allowed' : 'start-failed'))
  return () => ((cancelled = true), recording.cancel())
}

let playing: { audio: HTMLAudioElement; url: string; finish: () => void } | null = null

export function stopCloudSpeech() {
  playing?.audio.pause()
  playing?.finish()
}

/** Plays the server's voice. Resolves when it has finished (or was stopped); throws when it could not be fetched or played. */
export async function cloudSpeak(cloud: Cloud, text: string, lang: string, voice?: Voice): Promise<void> {
  stopCloudSpeech()
  const url = URL.createObjectURL(await cloud.tts(text, lang, voice))
  const audio = new Audio(url)
  await new Promise<void>((resolve, reject) => {
    const finish = () => {
      if (playing?.audio === audio) playing = null
      URL.revokeObjectURL(url)
      resolve()
    }
    playing = { audio, url, finish }
    audio.onended = finish
    audio.onerror = () => (URL.revokeObjectURL(url), reject(new Error('audio')))
    audio.play().catch((error) => (URL.revokeObjectURL(url), reject(error)))
  })
}
