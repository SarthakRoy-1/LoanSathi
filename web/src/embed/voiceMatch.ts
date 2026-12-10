// Decides whether a voice is one of the (at most two) saved on this device. Pure logic; the model that turns sound into numbers is voiceModel.ts.
// A match only changes the greeting. A clear mismatch twice in a row asks the BANK to check the customer; Sathi never takes an MPIN or password.

export interface Print { vector: number[]; /** What the customer called this voice. Older saved voices have none. */ name?: string }
export const MAX_VOICES = 2
export const RATE = 16_000
/** Less speech than this is too little to judge a voice; the last WINDOW_SECONDS of speech are judged. */
export const NEEDED_SECONDS = 2
export const WINDOW_SECONDS = 3
/** With two saved voices, the closer one must be this much closer than the other before Sathi says its name. */
export const MARGIN = 0.1
// shortcut: fixed cosine limits, not yet tuned on Indian voices or phone microphones; tune after testing with real people.
/** Enrolment wants at least this much speech in each sentence, and this much in all five, or the voiceprint is too thin to trust. */
export const MIN_CLIP_SECONDS = 2
export const MIN_TOTAL_SECONDS = 12
/** A sentence whose sound is this unlike the others (cosine to their average) is probably another speaker or noise. */
export const UNLIKE = 0.5
export const MATCH = 0.5
export const MISMATCH = 0.3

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

/** The parts of a recording where someone is speaking: 30 ms pieces clearly louder than silence. */
export function voiced(samples: Float32Array): Float32Array {
  const size = RATE * 0.03
  const out = new Float32Array(samples.length)
  let length = 0
  for (let at = 0; at + size <= samples.length; at += size) {
    const piece = samples.subarray(at, at + size)
    let energy = 0
    for (const v of piece) energy += v * v
    if (Math.sqrt(energy / size) > 0.015) {
      out.set(piece, length)
      length += size
    }
  }
  return out.slice(0, length)
}

export type Verdict = 'match' | 'unsure' | 'mismatch'
/** The verdict, and which saved voice came closest. */
export function judgeWho(vector: ArrayLike<number>, saved: Print[]): { verdict: Verdict; who: Print | null } {
  const scores = saved.map((p) => cosine(vector, p.vector))
  const best = Math.max(...scores)
  const second = [...scores].sort((a, b) => b - a)[1] ?? -1
  return { verdict: best >= MATCH && best - second >= MARGIN ? 'match' : best < MISMATCH ? 'mismatch' : 'unsure', who: saved[scores.indexOf(best)] ?? null }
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
 * Judges the last few seconds of speech each time something new is said, and counts clear mismatches in a row.
 * After a mismatch the window starts empty, so the second strike comes from new speech. A match also says which saved voice it was.
 */
export function watcher(embed: (speech: Float32Array) => Promise<ArrayLike<number>>, saved: () => Print[]) {
  let held = new Float32Array(0)
  let strikes = 0
  return async (samples: Float32Array): Promise<{ result: 'wait' | 'match' | 'unsure' | 'challenge'; who?: Print }> => {
    const fresh = voiced(samples)
    const speech = new Float32Array(held.length + fresh.length)
    speech.set(held)
    speech.set(fresh, held.length)
    held = speech.slice(-WINDOW_SECONDS * RATE)
    if (!fresh.length || held.length < NEEDED_SECONDS * RATE) return { result: 'wait' }
    const { verdict, who } = judgeWho(await embed(held), saved())
    // A short snatch may name someone, but only a full window counts against them: two strikes sign the customer out.
    if (verdict === 'mismatch' && held.length < WINDOW_SECONDS * RATE) return { result: 'unsure' }
    if (verdict === 'mismatch') held = new Float32Array(0)
    strikes = verdict === 'mismatch' ? strikes + 1 : 0
    return strikes >= 2 ? { result: 'challenge' } : verdict === 'match' ? { result: 'match', who: who! } : { result: 'unsure' }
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
