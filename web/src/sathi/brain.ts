// Keyless understanding: match what was said against phrases in the journey pack.
import { fieldError, findOffer } from '../journey.ts'
import type { Lang, Pack, Phrases, Screen } from '../journey.ts'
import { toWords } from './numbers.ts'
import { normalize } from './text.ts'

export interface Intent {
  say: string
  fieldId?: string
}

/** Length of the longest phrase (in any language) found as whole words, or 0. */
function score(said: string, phrases: Phrases): number {
  const padded = ` ${said} `
  return Math.max(0, ...Object.values(phrases).flat().map(normalize).filter((p) => p && padded.includes(` ${p} `)).map((p) => p.length))
}

export function stepIntent(pack: Pack, screen: Screen, lang: Lang, values: Record<string, string>): Intent {
  const next = screen.fields.find((f) => f.type !== 'info' && f.type !== 'button' && fieldError(f, values[f.id] ?? '') !== null)
    ?? screen.fields.find((f) => f.type === 'button')!
  return { say: `${screen.explain[lang]} ${next.label[lang]}।`.replace(/।$/, lang === 'en' ? '.' : '।'), fieldId: next.id }
}

export function feesIntent(pack: Pack, lang: Lang, values: Record<string, string>): Intent {
  const offer = findOffer(pack, values.loan_amount, values.tenure)
  if (!offer) return { say: pack.ui.feesFirst[lang] }
  const parts = (['processingFee', 'gst', 'emi', 'totalPayable'] as const).map(
    (key) => `${pack.ui[key][lang]}: ${toWords(offer.kfs[key], lang)} ${pack.ui.rupees[lang]}`,
  )
  return { say: parts.join('. ') + (lang === 'en' ? '.' : '।') }
}

export const helpIntent = (pack: Pack, lang: Lang): Intent => ({ say: `${pack.ui.helpline[lang]}: ${pack.helpline}` })

/** Returns null when nothing in the pack matches, so the caller can say it does not know. */
export function understand(pack: Pack, screen: Screen, lang: Lang, values: Record<string, string>, text: string): Intent | null {
  const said = normalize(text)
  if (!said) return null
  if (score(said, pack.commands.help)) return helpIntent(pack, lang)

  // A field on this screen is more specific than a general command.
  const [best] = screen.fields
    .map((field) => ({ field, points: score(said, field.phrases) }))
    .filter((m) => m.points)
    .sort((a, b) => b.points - a.points)
  const fees = score(said, pack.commands.fees)
  if (fees && fees >= (best?.points ?? 0)) return feesIntent(pack, lang, values)
  const step = score(said, pack.commands.step)
  if (step && step >= (best?.points ?? 0)) return stepIntent(pack, screen, lang, values)
  return best ? { say: best.field.explain[lang], fieldId: best.field.id } : null
}
