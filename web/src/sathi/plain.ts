// Turns the way people really talk ("umm… my my name is, sir, Sunita") into the words that matter, by fixed rules.
// shortcut: common hesitations only; free speech needs a language model (planned, not built).
import { parseAmount } from './numbers.ts'
import { normalize } from './text.ts'

const words = (text: string) => new Set(text.split(' ').map(normalize))

// Sounds and politeness that never change an answer.
const FILLERS = words(
  'um umm ummm uhm uh uhh er err hmm hmmm actually basically like well so sir madam ji haan maybe around about roughly approximately see okay '
  + 'अरे वो वह मतलब जी हाँ हां लगभग करीब आसपास अच्छा देखिए सर मैडम भैया दीदी हमको '
  + 'আচ্ছা ওই মানে আসলে মোটামুটি প্রায় হচ্ছে স্যার দাদা ম্যাডাম দিদি জি দেখুন',
)
const FILLER_PHRASES = /\b(you see|you know|i mean to say|i think)\b|वो क्या है कि|क्या है कि/giu

// "ten… no no, twelve": what follows one of these replaces the number said just before it.
const CORRECTIONS = /\s(?:no no|no sorry|sorry no|i mean|नहीं नहीं|माफ़ कीजिए|না না|সরি)[\s,]+/iu

function correct(text: string): string {
  const found = CORRECTIONS.exec(text)
  if (!found) return text
  const before = text.slice(0, found.index).trim().split(/\s+/)
  const after = text.slice(found.index + found[0].length)
  if (parseAmount(after) === null || parseAmount(before.join(' ')) === null) return text
  while (before.length && parseAmount(before[before.length - 1]) !== null) before.pop()
  return `${before.join(' ')} ${after}`.trim()
}

/** Drops fillers and a word stuttered twice in a row. */
function smooth(text: string): string {
  const kept = text.replace(FILLER_PHRASES, ' ').split(/\s+/)
    // A "ना" in the middle is a verbal tic; at the end, or alone, it can mean "no".
    .filter((word, i, all) => !FILLERS.has(normalize(word)) && !(normalize(word) === 'ना' && i < all.length - 1))
  return kept.filter((word, i) => i === 0 || normalize(word) !== normalize(kept[i - 1])).join(' ')
}

// Where the answer sits inside a longer sentence, for the box being asked about. The first group is kept.
const CORE: Record<string, RegExp[]> = {
  name: [
    /(?:my name is|people call me|call me|myself|this is|i am|i'm)\s+(.+?)(?=\s+(?:from|and|but|i|here)\b|[,.]|$)/iu,
    /(?:मेरा नाम|मैं)\s+(.+?)(?=\s+(?:है|हूँ|हूं|से|और)(?:\s|$)|[,।]|$)/u,
    /(?:আমার নাম|আমি)\s+(.+?)(?=\s+(?:থেকে|আর|এবং)(?:\s|$)|[,।]|$)/u,
  ],
  business: [
    /(?:i do|i run|i have|i am doing|doing)\s+(?:a\s+|an\s+)?(?:small\s+)?(.+?(?:work|shop|business|stall|store))\b/iu,
    /(?:मैं\s+)?(?:घर पर(?: ही)?\s+)?(\S+(?:\s+(?:का|की)\s+(?:काम|दुकान)))/u,
    /(?:আমি\s+)?(?:বাড়িতে(?:ই)?\s+)?(\S+(?:ের|র)\s+(?:কাজ|দোকান|ব্যবসা))/u,
  ],
  purpose: [
    /(?:want to|need to|have to|going to|like to|to)\s+((?:buy|purchase|repair|open|expand|start|get|pay)\b.+)$/iu,
    /(?:तो|इसलिए)\s+(.+?)\s+(?:लेनी|लेना|खरीदनी|खरीदना)(?:\s+है)?[।.]?$/u,
    /(?:তাই\s+)(.+?)\s+(?:কিনতে|কিনব|নিতে)(?:\s+\S+)?[।.]?$/u,
  ],
}

/** The words to read an answer from, empty when it was only fillers. `asked` is the box Sathi just asked about. */
export function plain(text: string, asked?: string): string {
  const clean = smooth(correct(text))
  // A sentence that also gives numbers may fill several boxes, so it is left whole.
  if (!asked || parseAmount(clean) !== null) return clean
  for (const pattern of CORE[asked] ?? []) {
    const core = pattern.exec(clean)?.[1]?.trim()
    if (core) return core
  }
  return clean
}
