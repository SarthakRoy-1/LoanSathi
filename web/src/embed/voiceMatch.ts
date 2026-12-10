// Decides whether a voice is one of the (at most two) saved on this device. Pure logic; the model that turns sound into numbers is voiceModel.ts.
// A match only changes the greeting. A clear mismatch twice in a row asks the BANK to check the customer; Sathi never takes an MPIN or password.

export interface Print { vector: number[]; /** How this person sounds in everyday requests on this device, learnt from sure matches. */ learnt?: number[]; /** What the customer called this voice. Older saved voices have none. */ name?: string }
export const MAX_VOICES = 2
export const RATE = 16_000
/** Less speech than this is too little to judge a voice. */
export const NEEDED_SECONDS = 1
/** The customer is signed out only after two or more clear mismatches in a row holding at least this much speech between them. */
export const STRIKE_SECONDS = 3.5
/** With two saved voices, the closer one must be this much closer than the other before Sathi says its name. */
export const MARGIN = 0.08
// shortcut: fixed cosine limits, not yet tuned on Indian voices or phone microphones; tune after testing with real people.
/** Enrolment wants at least this much speech in each sentence, and this much in all five, or the voiceprint is too thin to trust. */
export const MIN_CLIP_SECONDS = 2
export const MIN_TOTAL_SECONDS = 12
/** A sentence whose sound is this unlike the others (cosine to their average) is probably another speaker or noise. */
export const UNLIKE = 0.5
export const MATCH = 0.48
export const MISMATCH = 0.25

export function cosine(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let dot = 0
  let aa = 0
  let bb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    aa += a[i] * a[i]
    bb += b[i] * b[i]
  }
  return aa && bb ? dot / Math.sqrt(aa * bb) : 0
}

/** A name as the customer may keep it: no markup or braces, trimmed, at most 30 letters. */
export const cleanName = (name: unknown) => (typeof name === 'string' ? name.replace(/[<>{}]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30) : '')

/** The index of the recording that is too short to count, else -1. */
export const tooShort = (clips: ArrayLike<number>[]) => clips.findIndex((c) => c.length < MIN_CLIP_SECONDS * RATE)
/** True when the recordings together hold enough speech. */
export const enoughSpeech = (clips: ArrayLike<number>[]) => clips.reduce((n, c) => n + c.length, 0) >= MIN_TOTAL_SECONDS * RATE

const unit = (v: ArrayLike<number>) => {
  const size = Math.hypot(...Array.from(v)) || 1
  return Array.from(v, (x) => x / size)
}
/** The recording least like the average of the others when it is below UNLIKE, else -1. With only two, the later one is blamed. */
export function oddOne(vectors: ArrayLike<number>[]): number {
  if (vectors.length < 2) return -1
  let worst = -1
  let lowest = UNLIKE
  vectors.forEach((v, i) => {
    const rest = vectors.filter((_, j) => j !== i).map(unit)
    const mean = rest[0].map((_, k) => rest.reduce((sum, r) => sum + r[k], 0) / rest.length)
    const c = cosine(v, mean)
    if (c <= lowest) (worst = i), (lowest = c)
  })
  return worst
}

/** One saved voice from the recordings of the enrolment sentences: their average, each made the same length first. */
export function print(vectors: ArrayLike<number>[], name = ''): Print {
  const sum = new Array<number>(vectors[0].length).fill(0)
  for (const vector of vectors) {
    const size = Math.hypot(...Array.from(vector)) || 1
    for (let i = 0; i < sum.length; i++) sum[i] += vector[i] / size
  }
  return { vector: sum.map((v) => Math.round((v / vectors.length) * 1e5) / 1e5), ...(cleanName(name) ? { name: cleanName(name) } : {}) }
}

const loudness = (x: Float32Array) => Math.sqrt(x.reduce((sum, v) => sum + v * v, 0) / (x.length || 1))
/**
 * The speech in a recording, in one piece. What counts as speech follows the recording's own loudness, so a quiet
 * phone or laptop microphone is heard as well as a loud one (a fixed limit threw away most requests on a quiet one).
 */
export function voiced(samples: Float32Array): Float32Array {
  const size = RATE * 0.03
  const levels: number[] = []
  for (let at = 0; at + size <= samples.length; at += size) levels.push(loudness(samples.subarray(at, at + size)))
  const sorted = [...levels].sort((a, b) => a - b)
  const floor = sorted[Math.floor(sorted.length * 0.1)] ?? 0
  const peak = sorted[Math.floor(sorted.length * 0.95)] ?? 0
  // Nothing there, or a quiet sound that never changes (a fan, a hum): not a voice.
  if (peak < 0.004 || (peak < floor * 2 && peak < 0.05)) return new Float32Array(0)
  const gate = Math.max(0.002, Math.min(floor * 3, peak * 0.3), peak * 0.08)
  const out = new Float32Array(samples.length)
  let length = 0
  // A little on each side of every loud piece, so soft starts and ends of words stay and the speech is not chopped up.
  levels.forEach((_, i) => {
    if (!levels.slice(Math.max(0, i - 6), i + 7).some((l) => l > gate)) return
    out.set(samples.subarray(i * size, (i + 1) * size), length)
    length += size
  })
  // The model evens out the level itself.
  return out.slice(0, length)
}

export type Verdict = 'match' | 'unsure' | 'mismatch'
/** The verdict, and which saved voice came closest. */
export function judgeWho(vector: ArrayLike<number>, saved: Print[]): { verdict: Verdict; who: Print | null; score: number } {
  const scores = saved.map((p) => Math.max(cosine(vector, p.vector), p.learnt ? cosine(vector, p.learnt) : -1))
  const best = Math.max(...scores)
  const second = [...scores].sort((a, b) => b - a)[1] ?? -1
  return { verdict: best >= MATCH && best - second >= MARGIN ? 'match' : best < MISMATCH ? 'mismatch' : 'unsure', who: saved[scores.indexOf(best)] ?? null, score: best }
}
/**
 * Read sentences at setup do not sound quite like everyday requests. A request that surely matches what was recorded at setup
 * nudges a second voiceprint towards it. Sureness is always measured against the setup recording, so it cannot drift to someone else.
 */
export const SURE = 0.6
export function learnFrom(print: Print, vector: ArrayLike<number>): Print | null {
  if (cosine(vector, print.vector) < SURE) return null
  const heard = unit(vector)
  const before = unit(print.learnt ?? print.vector)
  return { ...print, learnt: before.map((v, i) => Math.round((v * 0.8 + heard[i] * 0.2) * 1e5) / 1e5) }
}
export const judge = (vector: ArrayLike<number>, saved: Print[]): Verdict => judgeWho(vector, saved).verdict

/** Who Sathi thinks is speaking: nobody heard yet (null), someone it is not sure of ('unsure'), or a saved voice. */
export type Speaker = { name: string } | 'unsure' | null
/**
 * The name Sathi may use. A recognised voice is called by its own name (an older voice without one, by the account's). Unsure means no name,
 * never the account holder's; and before anyone has been heard, two saved people also mean no name, since either may be there.
 */
export function nameFor(speaker: Speaker, voices: number, own: string): string {
  if (speaker === 'unsure') return ''
  if (speaker) return speaker.name || own
  return voices > 1 ? '' : own
}
/** The welcome to say when a voice is recognised after `last` (the name last welcomed, or null): once, and again only when the speaker changes. */
export const welcomeFor = (last: string | null, name: string): 'welcomeBack' | 'helloVoice' | null => (last === null ? 'welcomeBack' : last === name ? null : 'helloVoice')

/**
 * Judges each thing said on its own, so one person's words are never mixed into another's; only snatches too short to judge are joined,
 * and only while they are fresh. A clear mismatch is 'stranger'; two in a row ask the bank to check ('challenge').
 */
export function watcher(embed: (speech: Float32Array) => Promise<ArrayLike<number>>, saved: () => Print[], now: () => number = Date.now, learn: (before: Print, after: Print) => void = () => {}) {
  let short: Float32Array = new Float32Array(0)
  let shortAt = 0
  let strikes = 0
  let strangeSpeech = 0
  return async (samples: Float32Array): Promise<{ result: 'wait' | 'match' | 'unsure' | 'stranger' | 'challenge'; who?: Print }> => {
    const fresh = voiced(samples)
    if (!fresh.length) return { result: 'wait' }
    let speech: Float32Array = fresh
    if (fresh.length < NEEDED_SECONDS * RATE) {
      if (now() - shortAt > 20_000) short = new Float32Array(0)
      speech = new Float32Array(short.length + fresh.length)
      speech.set(short)
      speech.set(fresh, short.length)
      short = speech
      shortAt = now()
      if (speech.length < NEEDED_SECONDS * RATE) return { result: 'wait' }
    }
    short = new Float32Array(0)
    const vector = await embed(speech)
    const { verdict, who } = judgeWho(vector, saved())
    if (verdict === 'match' && speech.length >= 1.5 * RATE) {
      const better = learnFrom(who!, vector)
      if (better) learn(who!, better)
    }
    if (verdict === 'mismatch') {
      strikes++
      strangeSpeech += speech.length
      return { result: strikes >= 2 && strangeSpeech >= STRIKE_SECONDS * RATE ? 'challenge' : 'stranger' }
    }
    strikes = strangeSpeech = 0
    return verdict === 'match' ? { result: 'match', who: who! } : { result: 'unsure' }
  }
}

const key = (who: string) => `sathi-voice-prints-${who}`
export function savedVoices(who: string): Print[] {
  try {
    const list = JSON.parse(localStorage.getItem(key(who)) ?? '[]') as Print[]
    return Array.isArray(list) ? list.filter((p) => Array.isArray(p?.vector) && p.vector.length && p.vector.every((v) => Number.isFinite(v))).slice(0, MAX_VOICES).map((p) => ({ ...p, name: cleanName(p.name) || undefined })) : []
  } catch {
    return []
  }
}
/** Gives the saved voice at `index` a new name. False when there is no such voice, the name is empty or the browser will not keep it. */
export function renameVoice(who: string, index: number, name: string): boolean {
  const list = savedVoices(who)
  const clean = cleanName(name)
  if (!list[index] || !clean) return false
  list[index] = { ...list[index], name: clean }
  return keepVoices(who, list)
}
/** Deletes the saved voice at `index`. */
export function removeVoice(who: string, index: number): boolean {
  const list = savedVoices(who)
  return Boolean(list[index]) && keepVoices(who, list.filter((_, i) => i !== index))
}
/** False when the browser will not keep it. */
export function keepVoices(who: string, list: Print[]): boolean {
  try {
    if (list.length) localStorage.setItem(key(who), JSON.stringify(list.slice(0, MAX_VOICES)))
    else localStorage.removeItem(key(who))
    return true
  } catch {
    return false
  }
}
