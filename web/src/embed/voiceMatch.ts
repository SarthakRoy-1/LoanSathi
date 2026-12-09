// Decides whether a voice is one of the (at most two) saved on this device. Pure logic; the model that turns sound into numbers is voiceModel.ts.
// A match only changes the greeting. A clear mismatch twice in a row asks the BANK to check the customer; Sathi never takes an MPIN or password.

export interface Print { vector: number[] }
export const MAX_VOICES = 2
export const RATE = 16_000
/** Less speech than this is too little to judge a voice. */
export const NEEDED_SECONDS = 3
// shortcut: fixed cosine limits, not yet tuned on Indian voices or phone microphones; tune after testing with real people.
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

/** One saved voice from the recordings of the enrolment sentences: their average, each made the same length first. */
export function print(vectors: ArrayLike<number>[]): Print {
  const sum = new Array<number>(vectors[0].length).fill(0)
  for (const vector of vectors) {
    const size = Math.hypot(...Array.from(vector)) || 1
    for (let i = 0; i < sum.length; i++) sum[i] += vector[i] / size
  }
  return { vector: sum.map((v) => Math.round((v / vectors.length) * 1e5) / 1e5) }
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
export function judge(vector: ArrayLike<number>, saved: Print[]): Verdict {
  const best = Math.max(...saved.map((p) => cosine(vector, p.vector)))
  return best >= MATCH ? 'match' : best < MISMATCH ? 'mismatch' : 'unsure'
}

/** Gathers short requests until there is enough speech to judge, and counts clear mismatches in a row. */
export function watcher(embed: (speech: Float32Array) => Promise<ArrayLike<number>>, saved: () => Print[]) {
  let held: Float32Array[] = []
  let strikes = 0
  return async (samples: Float32Array): Promise<'wait' | 'match' | 'unsure' | 'challenge'> => {
    held.push(voiced(samples))
    const length = held.reduce((n, h) => n + h.length, 0)
    if (length < NEEDED_SECONDS * RATE) return 'wait'
    const speech = new Float32Array(length)
    held.reduce((at, h) => (speech.set(h, at), at + h.length), 0)
    held = []
    const verdict = judge(await embed(speech), saved())
    strikes = verdict === 'mismatch' ? strikes + 1 : 0
    return strikes >= 2 ? 'challenge' : verdict === 'match' ? 'match' : 'unsure'
  }
}

const key = (who: string) => `sathi-voice-prints-${who}`
export function savedVoices(who: string): Print[] {
  try {
    const list = JSON.parse(localStorage.getItem(key(who)) ?? '[]') as Print[]
    return Array.isArray(list) ? list.filter((p) => Array.isArray(p?.vector) && p.vector.length && p.vector.every((v) => Number.isFinite(v))).slice(0, MAX_VOICES) : []
  } catch {
    return []
  }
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
