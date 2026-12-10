import { describe, expect, it } from 'vitest'
import { cleanName, enoughSpeech, judge, judgeWho, keepVoices, learnFrom, MIN_CLIP_SECONDS, MIN_TOTAL_SECONDS, oddOne, print, RATE, removeVoice, renameVoice, savedVoices, tooShort, voiced, watcher } from '../web/src/embed/voiceMatch.ts'

const talk = (seconds: number) => Float32Array.from({ length: RATE * seconds }, (_, i) => 0.2 * Math.sin(i / 5))
const asha = print([[1, 0, 0], [0.9, 0.1, 0]], 'Asha')

describe('voice recognition decisions', () => {
  it('does not sign the customer out on one sentence, or on very little speech', async () => {
    const check = watcher(async () => [0, 0, 1], () => [asha])
    expect((await check(talk(1.2))).result).toBe('stranger')
    expect((await check(talk(1.2))).result).toBe('stranger')
    expect((await check(talk(1.2))).result).toBe('challenge')
    expect((await watcher(async () => [0, 0, 1], () => [asha])(talk(6))).result).toBe('stranger')
  })
  it('matches, doubts or rejects by closeness to any saved voice', () => {
    expect(judge([2, 0.1, 0], [asha])).toBe('match')
    expect(judge([0.4, 1, 0], [asha])).toBe('unsure')
    expect(judge([0, 0, 1], [asha])).toBe('mismatch')
    expect(judge([0, 0, 1], [asha, print([[0, 0, 1]])])).toBe('match')
  })
  it('learns only from a sure match with the setup recording', () => {
    expect(learnFrom(asha, [0.5, 0.9, 0])).toBeNull()
    const better = learnFrom(asha, [1, 0.5, 0])!
    expect(better.vector).toEqual(asha.vector)
    expect(judgeWho([1, 0.6, 0], [better]).score).toBeGreaterThan(judgeWho([1, 0.6, 0], [asha]).score)
  })
  it('says which saved voice it was', () => {
    const ravi = print([[0, 0, 1]], 'Ravi')
    expect(judgeWho([0, 0.1, 1], [asha, ravi]).who?.name).toBe('Ravi')
    expect(judgeWho([1, 0, 0], [asha, ravi]).who?.name).toBe('Asha')
  })
  it('drops silence', () => {
    expect(voiced(new Float32Array(RATE)).length).toBe(0)
    expect(voiced(talk(1)).length).toBeGreaterThan(RATE * 0.9)
  })
  it('waits for enough speech and challenges only after two clear mismatches in a row', async () => {
    let heard = [0, 0, 1]
    const check = watcher(async () => heard, () => [asha])
    expect((await check(talk(0.5))).result).toBe('wait')
    expect((await check(talk(3))).result).toBe('stranger')
    heard = [1, 0, 0]
    expect(await check(talk(4))).toMatchObject({ result: 'match', who: { name: 'Asha' } })
    heard = [0, 0, 1]
    expect((await check(talk(4))).result).toBe('stranger')
    expect((await check(talk(4))).result).toBe('challenge')
  })
  it('hears a quiet microphone as well as a loud one, and not a quiet hum', () => {
    const speechLike = (level: number) => Float32Array.from({ length: RATE * 2 }, (_, i) => level * Math.sin(i / 5) * (Math.floor(i / 4000) % 2 ? 1 : 0.02))
    expect(voiced(speechLike(0.012)).length).toBeGreaterThan(RATE)
    expect(voiced(speechLike(0.5)).length).toBeGreaterThan(RATE)
    expect(voiced(new Float32Array(RATE * 2).fill(0.006)).length).toBe(0)
  })
  it('does not join old snatches to new ones', async () => {
    let at = 0
    const check = watcher(async () => [1, 0, 0], () => [asha], () => at)
    expect((await check(talk(0.6))).result).toBe('wait')
    at = 60_000
    expect((await check(talk(0.6))).result).toBe('wait')
    expect((await check(talk(0.6))).result).toBe('match')
  })
})

describe('collecting enough speech when a voice is saved', () => {
  it('wants about 2 seconds in each sentence and 12 in all', () => {
    expect(MIN_CLIP_SECONDS).toBeGreaterThanOrEqual(2)
    expect(MIN_TOTAL_SECONDS).toBeGreaterThanOrEqual(12)
    expect(tooShort([talk(3), talk(1), talk(3)])).toBe(1)
    expect(tooShort([talk(2), talk(3)])).toBe(-1)
    expect(enoughSpeech([talk(3), talk(3), talk(3), talk(3)])).toBe(true)
    expect(enoughSpeech([talk(2), talk(2), talk(2), talk(2), talk(2)])).toBe(false)
  })
  it('finds a recording very unlike the others, and only then', () => {
    const same = [[1, 0.1, 0], [0.9, 0, 0.1], [1, 0.05, 0.05], [0.95, 0.1, 0]]
    expect(oddOne(same)).toBe(-1)
    expect(oddOne([...same.slice(0, 2), [0, 1, 0], ...same.slice(2)])).toBe(2)
    expect(oddOne([[1, 0, 0]])).toBe(-1)
    expect(oddOne([[1, 0, 0], [0, 1, 0]])).toBe(1)
    expect(oddOne([[1, 0, 0], [0.8, 0.5, 0]])).toBe(-1)
  })
})

describe('naming, renaming and deleting saved voices', () => {
  const store = new Map<string, string>()
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } })
  it('keeps clean names only, and old voices without a name stay valid', () => {
    expect(cleanName('  <b>Asha</b>   {x}  ')).toBe('bAsha/b x')
    expect(cleanName('x'.repeat(50))).toHaveLength(30)
    expect(cleanName(5)).toBe('')
    expect(print([[1, 0]]).name).toBeUndefined()
    store.set('sathi-voice-prints-c1', JSON.stringify([{ vector: [1, 0] }, { vector: [0, 1], name: 'Ravi' }, { vector: [1, 1], name: 7 }]))
    expect(savedVoices('c1').map((p) => p.name)).toEqual([undefined, 'Ravi'])
  })
  it('renames and deletes by position', () => {
    keepVoices('c2', [print([[1, 0]], 'Asha'), print([[0, 1]])])
    expect(renameVoice('c2', 1, '  Ravi ')).toBe(true)
    expect(renameVoice('c2', 1, '  ')).toBe(false)
    expect(renameVoice('c2', 5, 'Zed')).toBe(false)
    expect(savedVoices('c2').map((p) => p.name)).toEqual(['Asha', 'Ravi'])
    expect(removeVoice('c2', 0)).toBe(true)
    expect(savedVoices('c2').map((p) => p.name)).toEqual(['Ravi'])
    expect(removeVoice('c2', 3)).toBe(false)
  })
})
