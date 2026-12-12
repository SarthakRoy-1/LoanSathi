// A short tune when the microphone turns on (rising) and off (falling), so the customer knows without looking.
let context: AudioContext | null = null

/** A browser plays nothing until the customer has touched the page, so this is called on a tap. */
export function primeCue() {
  try {
    context ??= new AudioContext()
    void context.resume()
  } catch { /* no sound on this device: the colours still say it */ }
}

export function cue(on: boolean) {
  if (!context || context.state !== 'running') return
  const [from, to] = on ? [587, 880] : [587, 392]
  ;[from, to].forEach((pitch, i) => {
    const at = context!.currentTime + i * 0.09
    const tone = context!.createOscillator()
    const level = context!.createGain()
    tone.frequency.setValueAtTime(pitch, at)
    level.gain.setValueAtTime(0.0001, at)
    level.gain.exponentialRampToValueAtTime(0.09, at + 0.02)
    level.gain.exponentialRampToValueAtTime(0.0001, at + 0.085)
    tone.connect(level).connect(context!.destination)
    tone.start(at)
    tone.stop(at + 0.09)
  })
}

/** A soft double tick while an answer is being worked out, so a wait does not sound like a dead line. */
export function tick() {
  if (!context || context.state !== 'running') return
  ;[0, 0.13].forEach((after) => {
    const at = context!.currentTime + after
    const tone = context!.createOscillator()
    const level = context!.createGain()
    tone.frequency.setValueAtTime(660, at)
    level.gain.setValueAtTime(0.0001, at)
    level.gain.exponentialRampToValueAtTime(0.035, at + 0.01)
    level.gain.exponentialRampToValueAtTime(0.0001, at + 0.05)
    tone.connect(level).connect(context!.destination)
    tone.start(at)
    tone.stop(at + 0.06)
  })
}
