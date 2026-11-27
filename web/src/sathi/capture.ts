// Keyless value extraction: turns "my name is Sunita" into a suggested change. The guard still decides.
import { fieldError } from '../journey.ts'
import type { Field, Lang, Screen } from '../journey.ts'
import { parseAmount } from './numbers.ts'
import { normalize } from './text.ts'
import { isProtected } from './guard.ts'
import { score } from './match.ts'

export interface Change {
  fieldId: string
  action: 'fill' | 'select'
  value: string
}

const TRAILING = /[\s.,!?।]+(है|हैं|हूँ|हूं)?[\s.,!?।]*$/u

/** The words after a lead-in such as "my name is", or null when there is no lead-in. */
function afterLead(field: Field, text: string): string | null {
  const said = text.normalize('NFC')
  const lower = said.toLowerCase()
  const leads = Object.values(field.capture ?? {}).flat().sort((a, b) => b.length - a.length)
  for (const lead of leads) {
    const at = ` ${lower}`.indexOf(` ${lead.normalize('NFC').toLowerCase()} `)
    if (at >= 0) return said.slice(at + lead.normalize('NFC').length)
  }
  return null
}

export const spokenAfterLead = (field: Field, text: string) => afterLead(field, text) !== null

/** The value one field takes from words that belong to it. */
export const readField = (field: Field, text: string) => read(field, text, false)

const tidy = (value: string) => value.replace(TRAILING, '').trim()

/** The value this field would take from the words, or null. */
function read(field: Field, text: string, expected: boolean): string | null {
  if (field.type === 'text') {
    const rest = afterLead(field, text)
    const value = tidy(rest ?? (expected ? text : ''))
    return value && fieldError(field, value) === null ? value : null
  }
  if (field.type === 'select') {
    const said = normalize(text)
    const named = field.options!.filter((o) => o.phrases && score(said, o.phrases))
    if (named.length === 1) return named[0].value
    const amount = String(parseAmount(text))
    return field.options!.some((o) => o.value === amount) ? amount : null
  }
  if (field.type === 'number') {
    const amount = parseAmount(text)
    return amount !== null && fieldError(field, String(amount)) === null ? String(amount) : null
  }
  return null
}

export function capture(screen: Screen, lang: Lang, text: string, expected?: string): Change | null {
  const said = normalize(text)
  // "Continue" is a button, not somebody's name.
  if (screen.fields.some((f) => (f.type === 'button' || f.type === 'upload') && score(said, f.phrases) === said.length)) return null
  const found = screen.fields
    .filter((field) => !isProtected(field))
    .map((field) => ({
      field,
      value: read(field, text, field.id === expected),
      led: field.type === 'text' && afterLead(field, text) !== null,
      points: score(said, field.phrases),
    }))
    .filter((m): m is typeof m & { value: string } => m.value !== null)

  // Order of trust: an explicit lead-in, a field the words name, the field just asked about, then the only possible one.
  const byName = found.filter((m) => m.points).sort((a, b) => b.points - a.points)
  const match = found.find((m) => m.led) ?? byName[0] ?? found.find((m) => m.field.id === expected) ?? (found.length === 1 ? found[0] : undefined)
  if (!match) return null
  return { fieldId: match.field.id, action: match.field.type === 'select' ? 'select' : 'fill', value: match.value }
}
