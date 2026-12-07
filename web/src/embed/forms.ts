// "Do it for me" on a bank's own form: Sathi asks each box in turn, fills the answer and lights the box, reads everything back with each
// box lit, and on a clear yes leaves the form filled and lights the submit button. It never presses it. Cancel puts every box back.
// Writing to a box is fill.ts's job alone. Nothing here reads or writes a value, clicks, or submits.
import type { Lang, Pack, Phrases, SiteField, SiteForm } from '../journey.ts'
import { parseReply } from '../sathi/confirm.ts'
import { score } from '../sathi/match.ts'
import { parseAmount } from '../sathi/numbers.ts'
import { plain } from '../sathi/plain.ts'
import { normalize } from '../sathi/text.ts'
import { current, put, refuses } from './fill.ts'
import type { Box } from './fill.ts'
import { fill as words, isSecret } from './siteVoice.ts'
import { FORM } from './strings.ts'

/** What Sathi should say next, and which element to light while saying it. `mine` marks a button only the customer presses. */
export interface Step { say: string; light?: string; mine?: boolean }
export interface Turn { steps: Step[]; end?: 'finished' | 'cancelled' }

const MOST = 1e10
// "My name is", "it is", "the purpose is", "call me", "for" in front of a spoken answer; and in Hindi "मेरा नाम" in front of it.
const LEAD = /^(?:(?:my|the|its?|this|that)\s+(?:[a-z]+\s+){0,2}?(?:is|are)\s+|it's\s+|i\s+am\s+|i'm\s+|call me\s+|for\s+|(?:मेरा|मेरी|इसका|इसकी)\s+\S+\s+|(?:नाम|मकसद)\s+)/iu
const label = (field: SiteField, phrases = field.phrases): Phrases => ({ hi: [field.label.hi, ...(phrases?.hi ?? [])], en: [field.label.en, ...(phrases?.en ?? [])] })

export function startForm(pack: Pack, form: SiteForm, lang: () => Lang, find: (selector: string) => Box | null) {
  const protect = pack.site?.protect ?? []
  const said = (text: { hi: string; en: string }, extra: Record<string, string> = {}) => words(text[lang()], extra)
  const secretSay = () => pack.ui.bvSecret[lang()]
  const original = new Map<string, string>()
  const shown = new Map<string, string>()
  let phase: 'questions' | 'confirming' | 'changing' = 'questions'
  let at = 0
  let tries = 0
  // When one box is changed after the read-back, only that one is asked again.
  let again: SiteField | null = null

  const refusals: Step[] = []
  const boxes = form.fields.filter((field) => {
    const box = find(field.selector)
    if (box && refuses(box, protect)) refusals.push({ say: said(FORM.refused, { label: field.label[lang()] }), light: field.selector })
    return box && !refuses(box, protect)
  })

  const ask = (field: SiteField, retry = false): Step => {
    const options = field.options?.map((o) => o.label[lang()]).join(', ')
    const text = field.type === 'select' ? said(FORM.askChoice, { label: field.label[lang()], options: options ?? '' }) : said(retry ? FORM.askAgain : FORM.ask, { label: field.label[lang()] })
    return { say: text, light: field.selector }
  }

  const restore = () => {
    for (const [selector, value] of original) {
      const box = find(selector)
      if (box) put(box, value, protect)
    }
  }
  const stop = (text: { hi: string; en: string }): Turn => {
    restore()
    return { steps: [{ say: said(text) }], end: 'cancelled' }
  }

  function review(): Turn {
    phase = 'confirming'
    again = null
    tries = 0
    const filled = boxes.filter((field) => shown.has(field.selector))
    return {
      steps: [
        { say: said(FORM.review) },
        ...filled.map((field) => ({ say: said(FORM.item, { label: field.label[lang()], value: shown.get(field.selector)! }), light: field.selector })),
        { say: said(FORM.confirm) },
      ],
    }
  }

  function next(): Turn {
    if (again) return review()
    if (at >= boxes.length) return review()
    tries = 0
    return { steps: [ask(boxes[at])] }
  }

  /** The value the words give this box and the way it is read back, or null. */
  function understand(field: SiteField, text: string): { value: string; shown: string } | null {
    if (field.type === 'number') {
      const amount = parseAmount(plain(text))
      return amount !== null && Number.isInteger(amount) && amount >= 0 && amount < MOST ? { value: String(amount), shown: String(amount) } : null
    }
    if (field.type === 'select') {
      const said = normalize(text)
      const [best] = (field.options ?? [])
        .map((option) => ({ option, points: Math.max(score(said, { hi: [option.label.hi, ...(option.phrases?.hi ?? [])], en: [option.label.en, ...(option.phrases?.en ?? [])] }), normalize(option.value) === said ? 1 : 0) }))
        .filter((o) => o.points).sort((a, b) => b.points - a.points)
      return best ? { value: best.option.value, shown: best.option.label[lang()] } : null
    }
    const value = plain(text, field.selector.slice(1)).replace(LEAD, '').replace(/(?:\s+(?:है|हैं|हूँ|हूं))?[\s.,!?।]*$/u, '').trim().slice(0, 80)
    return value ? { value, shown: value } : null
  }

  /** The box whose name was said, or null. */
  const named = (text: string) => {
    const said = normalize(text)
    const [best] = boxes.map((field) => ({ field, points: score(said, label(field)) })).filter((b) => b.points).sort((a, b) => b.points - a.points)
    return best?.field ?? null
  }

  function begin(): Turn {
    if (!boxes.length) return { steps: [{ say: said(FORM.missing) }], end: 'cancelled' }
    return { steps: [{ say: said(FORM.start) }, ...refusals, ...next().steps] }
  }

  function hear(text: string): Turn {
    if (score(normalize(text), pack.commands.cancel)) return stop(FORM.cancelled)
    if (isSecret(pack, text)) return { steps: [{ say: secretSay() }, ...(phase === 'questions' ? [ask(again ?? boxes[at], true)] : [])] }

    if (phase === 'confirming' || phase === 'changing') {
      const field = named(text)
      if (field) {
        phase = 'questions'
        again = field
        tries = 0
        return { steps: [ask(field)] }
      }
      // An unclear answer counts as no. A yes after asking what to change is not an answer to that question.
      if (phase === 'confirming' && parseReply(text) === 'yes') {
        return { steps: [{ say: said(FORM.finished), light: form.submit, mine: true }], end: 'finished' }
      }
      if (phase === 'changing' && ++tries >= 2) return stop(FORM.cancelled)
      phase = 'changing'
      return { steps: [{ say: said(tries ? FORM.notSure : FORM.whichChange) }] }
    }

    const field = again ?? boxes[at]
    if (!field.required && FORM.skipWords[lang()].some((word) => normalize(text) === normalize(word))) {
      if (!again) at++
      return { steps: [{ say: said(FORM.skipped) }, ...next().steps] }
    }
    const got = understand(field, text)
    const box = find(field.selector)
    if (!got || !box) {
      if (++tries < 2) return { steps: [ask(field, true)] }
      // Asked twice: a box that is not required is left as it was; a required one ends the form, with everything put back.
      if (field.required) return stop(FORM.gaveUp)
      if (!again) at++
      return { steps: [{ say: said(FORM.skipped) }, ...next().steps] }
    }
    if (!original.has(field.selector)) original.set(field.selector, current(box))
    // put() refuses a box that has become a secret since the form began; then it is left alone and the next one is asked.
    const written = put(box, got.value, protect)
    if (written) shown.set(field.selector, got.shown)
    if (!again) at++
    const rest = next()
    return written ? rest : { steps: [{ say: said(FORM.refused, { label: field.label[lang()] }), light: field.selector }, ...rest.steps] }
  }

  /** The question now waiting for an answer, asked again: after the customer asked something else, so the flow carries on where it was. */
  function repeat(): Turn {
    if (phase === 'confirming') return { steps: [{ say: said(FORM.confirm) }] }
    if (phase === 'changing') return { steps: [{ say: said(FORM.whichChange) }] }
    return { steps: [ask(again ?? boxes[at], true)] }
  }

  return {
    begin,
    hear,
    repeat,
    /** The card was closed: every box goes back as it was, with nothing said. */
    cancel: () => restore(),
  }
}
export type Flow = ReturnType<typeof startForm>
