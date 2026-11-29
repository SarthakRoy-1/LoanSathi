// Spoken amounts to digits, and digits to Indian-style words, in hi, en and bn.
import type { Lang } from '../journey.ts'
import { normalize } from './text.ts'

const list = (text: string) => text.split(' ')

// Index = value, 0 to 99. Hindi and Bengali have a separate word for each.
const WORDS: Record<Lang, string[]> = {
  en: [
    ...list('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'),
    ...list('twenty thirty forty fifty sixty seventy eighty ninety').flatMap((ten) => [
      ten,
      ...list('one two three four five six seven eight nine').map((one) => `${ten}-${one}`),
    ]),
  ],
  hi: list(
    'शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस ' +
      'बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस ' +
      'चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ ' +
      'साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी ' +
      'अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे',
  ),
  bn: list(
    'শূন্য এক দুই তিন চার পাঁচ ছয় সাত আট নয় দশ এগারো বারো তেরো চৌদ্দ পনেরো ষোলো সতেরো আঠারো উনিশ ' +
      'বিশ একুশ বাইশ তেইশ চব্বিশ পঁচিশ ছাব্বিশ সাতাশ আটাশ উনত্রিশ ত্রিশ একত্রিশ বত্রিশ তেত্রিশ চৌত্রিশ পঁয়ত্রিশ ছত্রিশ সাঁইত্রিশ আটত্রিশ উনচল্লিশ ' +
      'চল্লিশ একচল্লিশ বিয়াল্লিশ তেতাল্লিশ চুয়াল্লিশ পঁয়তাল্লিশ ছেচল্লিশ সাতচল্লিশ আটচল্লিশ উনপঞ্চাশ পঞ্চাশ একান্ন বায়ান্ন তিপ্পান্ন চুয়ান্ন পঞ্চান্ন ছাপ্পান্ন সাতান্ন আটান্ন উনষাট ' +
      'ষাট একষট্টি বাষট্টি তেষট্টি চৌষট্টি পঁয়ষট্টি ছেষট্টি সাতষট্টি আটষট্টি উনসত্তর সত্তর একাত্তর বাহাত্তর তিয়াত্তর চুয়াত্তর পঁচাত্তর ছিয়াত্তর সাতাত্তর আটাত্তর উনআশি ' +
      'আশি একাশি বিরাশি তিরাশি চুরাশি পঁচাশি ছিয়াশি সাতাশি অষ্টাশি উননব্বই নব্বই একানব্বই বিরানব্বই তিরানব্বই চুরানব্বই পঁচানব্বই ছিয়ানব্বই সাতানব্বই আটানব্বই নিরানব্বই',
  ),
}

const SCALES: Record<Lang, [number, string][]> = {
  en: [[10_000_000, 'crore'], [100_000, 'lakh'], [1000, 'thousand'], [100, 'hundred']],
  hi: [[10_000_000, 'करोड़'], [100_000, 'लाख'], [1000, 'हज़ार'], [100, 'सौ']],
  bn: [[10_000_000, 'কোটি'], [100_000, 'লাখ'], [1000, 'হাজার'], [100, 'শো']],
}

const VALUES = new Map<string, number>()
const MULTIPLIERS = new Map<string, number>()
for (const words of Object.values(WORDS))
  words.forEach((word, value) => VALUES.set(normalize(word).replaceAll(' ', ''), value))
for (const scales of Object.values(SCALES)) for (const [value, word] of scales) MULTIPLIERS.set(normalize(word), value)
// Common alternative spellings that speech recognition produces.
for (const [word, value] of [['पांच', 5], ['छः', 6], ['পনের', 15], ['বারো', 12], ['কুড়ি', 20], ['তিরিশ', 30], ['डेढ़', 1.5], ['ढाई', 2.5], ['দেড়', 1.5], ['আড়াই', 2.5]] as const)
  VALUES.set(normalize(word), value)
for (const [word, value] of [['lac', 100_000], ['lakhs', 100_000], ['লক্ষ', 100_000], ['শ', 100], ['শত', 100]] as const)
  MULTIPLIERS.set(normalize(word), value)
const HALF = new Set(['साढ़े', 'সাড়ে'].map(normalize))
// "Quarter more/less" words change the amount, so refuse to guess.
const UNSUPPORTED = new Set(['सवा', 'पौने', 'সোয়া', 'পৌনে', 'half', 'quarter', 'point'].map(normalize))

// A hundred is often said as one word (আঠারোশো, দুশো), so the number is split off it.
const JOINED_HUNDRED = new RegExp(`^(.+?)(${['शो', 'सौ', 'শো', 'শত', 'শ'].map(normalize).join('|')})$`)
const SHORT = new Map(Object.entries({ দু: 'দুই', ছ: 'ছয়' }).map(([a, b]) => [normalize(a), normalize(b)]))
function splitHundred(token: string): string[] {
  const [, head, hundred] = (!VALUES.has(token) && token.match(JOINED_HUNDRED)) || []
  const number = head && (SHORT.get(head) ?? head)
  return number && VALUES.has(number) ? [number, hundred] : [token]
}

// Devanagari and Bengali digits both start at offset 0x66 in their 128-character block.
const digit = (c: string) => String((c.charCodeAt(0) & 0x7f) - 0x66)

export const asciiDigits = (text: string) => text.replace(/[०-९০-৯]/g, digit)

/** The single amount said in the text, or null when there is none, several, or it is unclear. */
export function parseAmount(text: string): number | null {
  const plain = asciiDigits(text)
    .replace(/(\d),(?=\d)/g, '$1')
    .replace(/(\d)\.(?=\d)/g, '$1point')
  const tokens: string[] = []
  const raw = normalize(plain).split(' ')
  for (let i = 0; i < raw.length; i++) {
    // "twenty five" and "twenty-five" are both one number.
    const joined = raw[i] + (raw[i + 1] ?? '')
    if (/ty$/.test(raw[i]) && VALUES.has(`${raw[i]}-${raw[i + 1]}`.replace('-', ''))) tokens.push(joined), i++
    else tokens.push(...raw[i].split(/(?<=\d)(?=\p{L})/u).flatMap(splitHundred))
  }

  const groups: number[] = []
  let total = 0
  let current = 0
  let active = false
  let half = false
  const close = () => {
    if (active) groups.push(total + current)
    total = current = 0
    active = false
  }
  let previous = ''
  for (const token of tokens) {
    if (UNSUPPORTED.has(token) || /\dpoint\d/.test(token)) return null
    const multiplier = MULTIPLIERS.get(token)
    const value = /^\d+$/.test(token) ? Number(token) : VALUES.get(token)
    if (HALF.has(token)) {
      half = true
    } else if (multiplier) {
      const base = current || 1
      if (multiplier === 100) current = base * 100
      else {
        total += base * multiplier
        current = 0
      }
      active = true
      previous = 'multiplier'
    } else if (value !== undefined) {
      // Two plain numbers in a row ("five six") is not one amount.
      if (previous === 'value' && !(current % 100 === 0 && current > 0)) close()
      current += value + (half ? 0.5 : 0)
      half = false
      active = true
      previous = 'value'
    } else if (!(token === 'and' && active)) {
      close()
      previous = ''
    }
  }
  close()
  return groups.length === 1 && Number.isInteger(groups[0]) ? groups[0] : null
}

/** 125000 -> "one lakh twenty-five thousand" in the chosen language. */
export function toWords(amount: number, lang: Lang): string {
  if (!Number.isInteger(amount) || amount < 0 || amount >= 1_000_000_000) throw new RangeError(`cannot read ${amount}`)
  if (amount < 100) return WORDS[lang][amount]
  const [scale, name] = SCALES[lang].find(([value]) => amount >= value)!
  const head = `${toWords(Math.floor(amount / scale), lang)} ${name}`
  return amount % scale ? `${head} ${toWords(amount % scale, lang)}` : head
}
