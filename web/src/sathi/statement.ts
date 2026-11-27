// Several details from one statement, such as "my name is Sunita and I need 20000 rupees". The guard still decides.
import type { Field, Lang, Screen } from '../journey.ts'
import { capture, readField, spokenAfterLead } from './capture.ts'
import type { Change } from './capture.ts'
import { isProtected } from './guard.ts'
import { score } from './match.ts'
import { parseAmount } from './numbers.ts'
import { normalize } from './text.ts'

// A new detail usually begins with one of these, so a statement is cut there and at punctuation.
const STARTERS = new Set(['i', 'my', 'repay', 'मुझे', 'मैं', 'मेरा', 'मेरी', 'আমার', 'আমি', 'আমাকে'].map(normalize))
const JOINERS = new Set(['and', 'और', 'আর', 'এবং'].map(normalize))

function clauses(text: string): string[] {
  const words = text.trim().split(/\s+/)
  const parts: string[][] = [[]]
  words.forEach((word, i) => {
    const plain = normalize(word)
    // "tea and snacks" stays whole: a joiner only cuts when a new detail follows it.
    if (JOINERS.has(plain) && STARTERS.has(normalize(words[i + 1] ?? ''))) return void parts.push([])
    if (STARTERS.has(plain)) parts.push([])
    parts[parts.length - 1].push(word)
    if (/[,;.!?।]$/u.test(word)) parts.push([])
  })
  return parts.filter((p) => p.length).map((p) => p.join(' '))
}

/** What one part of a statement clearly says. Anything doubtful is left out, to be asked. */
function readClause(fields: Field[], clause: string): Change[] {
  const said = normalize(clause)
  const change = (field: Field, value: string): Change => ({ fieldId: field.id, action: field.type === 'select' ? 'select' : 'fill', value })
  const texts = fields.flatMap((field) => {
    const value = field.type === 'text' && spokenAfterLead(field, clause) ? readField(field, clause) : null
    return value ? [change(field, value)] : []
  })
  // Words used as somebody's name or business are not also read as another detail.
  if (texts.length) return texts

  const found = fields.filter((f) => f.type === 'select').flatMap((field) => {
    const named = field.options!.filter((o) => o.phrases && score(said, o.phrases))
    return named.length === 1 ? [change(field, named[0].value)] : []
  })
  const amount = parseAmount(clause)
  if (amount === null) return found
  // One number fits one field: the only possible one, or the one these words name best.
  const [first, second] = fields
    .filter((f) => !found.some((c) => c.fieldId === f.id)
      && (f.type === 'number' ? readField(f, String(amount)) !== null : f.options?.some((o) => o.value === String(amount))))
    .map((field) => ({ field, points: score(said, field.phrases) }))
    .sort((a, b) => b.points - a.points)
  if (first && (!second || first.points > second.points)) found.push(change(first.field, String(amount)))
  return found
}

/** Every detail in what was said. A short answer is handled exactly as `capture` does. */
export function captureAll(screen: Screen, lang: Lang, text: string, expected?: string): Change[] {
  const fields = screen.fields.filter((f) => !isProtected(f))
  const parts = clauses(text)
  const found = parts.flatMap((part) => readClause(fields, part))
  // Two different values for one field is doubt, so neither is kept.
  const sure = found.filter((c, i) => found.findIndex((o) => o.fieldId === c.fieldId) === i
    && found.every((o) => o.fieldId !== c.fieldId || o.value === c.value))
  if (sure.length > 1 || (sure.length === 1 && parts.length > 1)) return sure
  const one = capture(screen, lang, text, expected)
  return one ? [one] : []
}
