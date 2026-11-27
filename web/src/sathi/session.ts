// The conversation: which mode, what was asked, and what is waiting for a "yes". No page access here.
import { fieldError, findOffer, KFS_KEYS } from '../journey.ts'
import type { Field, Lang, Pack, Screen } from '../journey.ts'
import { understand } from './brain.ts'
import { captureAll } from './statement.ts'
import { parseReply } from './confirm.ts'
import { guard, isProtected } from './guard.ts'
import type { Action, Mode, Verdict } from './guard.ts'
import { score } from './match.ts'
import { parseAmount, toWords } from './numbers.ts'
import { normalize } from './text.ts'

export interface Context {
  screen: Screen | undefined
  lang: Lang
  values: Record<string, string>
}

/** An approved change for the page. Only `answer(true)` ever produces one. */
export interface Act {
  fieldId: string
  action: Action
  value?: string
  /** The question and answer, read out while the box is being filled. */
  line?: string
}

export interface Out {
  say: string
  highlight?: string
  acts?: Act[]
  /** True when nothing was understood, so the widget can offer buttons. */
  failed?: boolean
}

type Pending = Extract<Verdict, { kind: 'confirm' }> & { screenId: string }

export function createSession(pack: Pack) {
  let mode: Mode = null
  /** What the next "yes" approves: one button press, or every answer just read out. */
  let pending: Pending[] = []
  /** Answers heard but not yet written into the page, by field id. */
  let drafts: Record<string, Act> = {}
  let draftScreen: string | undefined
  let expected: string | undefined
  let checking = false
  let misses = 0

  const t = (key: string, ctx: Context, words: Record<string, string> = {}) =>
    pack.ui[key][ctx.lang].replace(/\{(\w+)\}/g, (_, name) => words[name] ?? '')

  function shown(field: Field, value: string, ctx: Context): string {
    const option = field.options?.find((o) => o.value === value)
    if (option) return option.label[ctx.lang]
    return field.type === 'number' ? `${toWords(Number(value), ctx.lang)} ${t('rupees', ctx)}` : value
  }

  /** Asks before pressing a button. Values go through `collect` and `review` instead. */
  function propose(intent: Act, ctx: Context): Out | null {
    const verdict = guard(ctx.screen!, intent, mode)
    if (verdict.kind !== 'confirm') return null
    pending = [{ ...verdict, screenId: ctx.screen!.id }]
    return { say: t('confirmPress', ctx, { field: verdict.field.label[ctx.lang] }), highlight: verdict.field.id }
  }

  const line = (field: Field, value: string, ctx: Context) => `${field.label[ctx.lang]}: ${shown(field, value, ctx)}`
  const stop = (ctx: Context) => (ctx.lang === 'en' ? '.' : '।')

  /** Keeps answers without touching the page, or returns null if the guard refuses them all. */
  function collect(changes: Act[], ctx: Context): Out | null {
    const kept = changes.flatMap((change) => {
      const verdict = guard(ctx.screen!, change, mode)
      return verdict.kind === 'confirm' ? [{ fieldId: verdict.field.id, action: verdict.action, value: verdict.value }] : []
    })
    if (!kept.length) return null
    for (const act of kept) drafts[act.fieldId] = act
    draftScreen = ctx.screen!.id
    pending = []
    expected = undefined
    return after(t('noted', ctx), prompt(ctx))
  }

  /** Reads every kept answer back and asks for the one yes that fills them all. */
  function review(ctx: Context): Out {
    const items = ctx.screen!.fields.flatMap((field) => {
      const verdict = drafts[field.id] && guard(ctx.screen!, drafts[field.id], mode)
      return verdict?.kind === 'confirm' ? [{ ...verdict, screenId: ctx.screen!.id }] : []
    })
    pending = items
    expected = undefined
    const answers = items.map((i) => line(i.field, i.value!, ctx) + stop(ctx)).join(' ')
    return { say: `${t('reviewIntro', ctx)} ${answers} ${t('reviewConfirm', ctx)}`, highlight: items[0]?.field.id }
  }

  /** What to say about the next unfinished thing on this screen. */
  function prompt(ctx: Context): Out {
    const screen = ctx.screen!
    const field = screen.fields.find((f) => f.type !== 'info' && f.type !== 'button' && !drafts[f.id] && fieldError(f, ctx.values[f.id] ?? '') !== null)
      ?? screen.fields.find((f) => f.type === 'button')!
    const highlight = field.id
    const answerable = !isProtected(field) && field.actions.some((a) => a === 'fill' || a === 'select')
    // Every question is asked before any answer is written.
    if (mode === 'do' && !answerable && Object.keys(drafts).length) return review(ctx)
    if (mode !== 'do') return { say: field.explain[ctx.lang], highlight }
    if (isProtected(field)) return { say: `${t('yourStep', ctx)} ${field.explain[ctx.lang]}`, highlight }
    if (field.type === 'button' || field.type === 'upload')
      return propose({ fieldId: field.id, action: field.type === 'button' ? 'next' : 'open_upload' }, ctx)!
    expected = field.id
    const choices = field.options ? ` ${field.options.map((o) => o.label[ctx.lang]).join(', ')}` : ''
    return { say: t('ask', ctx, { field: field.label[ctx.lang] }) + choices, highlight }
  }

  const after = (lead: string, out: Out): Out => ({ ...out, say: `${lead} ${out.say}` })

  function readTerms(ctx: Context): string {
    const offer = findOffer(pack, ctx.values.loan_amount, ctx.values.tenure)
    if (!offer) return t('feesFirst', ctx)
    const end = ctx.lang === 'en' ? '. ' : '। '
    return KFS_KEYS.map((key) => {
      const value = key === 'apr' || key === 'interestRate' ? `${offer.kfs[key]}%` : `${toWords(offer.kfs[key], ctx.lang)} ${t('rupees', ctx)}`
      return `${t(key, ctx)}: ${value}`
    }).join(end) + end.trim()
  }

  /** Called when the screen or language changes. */
  function enter(ctx: Context): Out {
    pending = []
    expected = undefined
    checking = false
    misses = 0
    // Answers survive a language change, but never move to another screen.
    if (draftScreen !== ctx.screen?.id) drafts = {}
    if (!ctx.screen) return { say: t('doneText', ctx) }
    if (!mode) return { say: t('modeQuestion', ctx) }
    if (ctx.screen.id === 'kfs' && findOffer(pack, ctx.values.loan_amount, ctx.values.tenure)) {
      checking = true
      return { say: `${readTerms(ctx)} ${t('checkEmi', ctx)}` }
    }
    return after(ctx.screen.explain[ctx.lang], prompt(ctx))
  }

  function choose(next: Exclude<Mode, null>, ctx: Context): Out {
    mode = next
    if (next === 'guide') drafts = {}
    const out = enter(ctx)
    return after(t(next === 'do' ? 'modeDo' : 'modeGuide', ctx), out)
  }

  /** The reply to "shall I?". Anything but a clear yes changes nothing. */
  function answer(yes: boolean, ctx: Context): Out {
    const waiting = pending
    pending = []
    if (!waiting.length) return { say: t('cancelled', ctx) }
    const acts: Act[] = waiting.map(({ field, action, value }) => ({
      fieldId: field.id, action, value, line: value === undefined ? undefined : line(field, value, ctx),
    }))
    // Checked again: the screen or mode may have changed since the question was asked. One refusal stops all.
    const allowed = waiting.every((w, i) => w.screenId === ctx.screen?.id && guard(ctx.screen, acts[i], mode).kind === 'confirm')
    const batch = waiting[0].value !== undefined
    if (!yes || !allowed) return { say: t(batch && allowed ? 'whichChange' : 'cancelled', ctx), highlight: waiting[0].field.id }
    drafts = {}
    expected = undefined
    return { say: t('done', ctx), highlight: acts[0].fieldId, acts }
  }

  function askAgain(said: string, ctx: Context): Out | null {
    const named = ctx.screen!.fields.find((f) => drafts[f.id] && score(said, f.phrases))
    if (!named) return null
    delete drafts[named.id]
    return prompt(ctx)
  }

  function hear(text: string, ctx: Context): Out {
    const screen = ctx.screen
    if (!screen) return { say: t('doneText', ctx) }
    const said = normalize(text)
    const wantsDo = score(said, pack.commands.doMode)
    const wantsGuide = score(said, pack.commands.guideMode)

    if (pending.length) {
      const reply = parseReply(text)
      if (reply === 'yes') return answer(true, ctx)
      if (wantsGuide) return choose('guide', ctx)
      if (pending[0].value === undefined) return answer(false, ctx)
      // A correction such as "my income is 20000" replaces that answer, and everything is read out again.
      const fixed = collect(captureAll(screen, ctx.lang, text), ctx)
      if (fixed) return fixed
      const refused = answer(false, ctx)
      return askAgain(said, ctx) ?? refused
    }
    if (wantsGuide > wantsDo) return choose('guide', ctx)
    if (wantsDo) return choose('do', ctx)
    // No clear choice means guiding, so a misheard answer never makes the app act.
    if (!mode) {
      mode = 'guide'
      const reply = hear(text, ctx)
      return after(t('modeGuide', ctx), reply.failed ? prompt(ctx) : reply)
    }

    // A bare yes or no is never somebody's answer. After "no", a yes only reads the list again.
    const reply = parseReply(text)
    if (mode === 'do' && (reply === 'yes' || (reply === 'no' && !said.includes(' ')))) {
      if (expected) return prompt(ctx)
      if (Object.keys(drafts).length) return review(ctx)
    }

    const question = /\?\s*$/.test(text) || score(said, pack.commands.question) > 0
    if (checking) {
      const amount = parseAmount(text)
      if (amount !== null) {
        checking = false
        const emi = findOffer(pack, ctx.values.loan_amount, ctx.values.tenure)!.kfs.emi
        const verdict = amount === emi ? t('checkRight', ctx) : t('checkWrong', ctx, { value: toWords(emi, ctx.lang) })
        return after(verdict, prompt(ctx))
      }
    }

    const command = score(said, pack.commands.help) || score(said, pack.commands.fees) || score(said, pack.commands.step)
    if (!question && !command) {
      const changes = captureAll(screen, ctx.lang, text, expected)
      if (changes.length) {
        misses = 0
        const field = screen.fields.find((f) => f.id === changes[0].fieldId)!
        return collect(changes, ctx) ?? { say: field.explain[ctx.lang], highlight: field.id }
      }
      // Naming a field that already has an answer asks that question again.
      const again = !expected && askAgain(said, ctx)
      if (again) return again
    }

    const intent = understand(pack, screen, ctx.lang, ctx.values, text)
    if (!intent) return { say: t(++misses < 2 ? 'repeat' : 'noMatch', ctx), failed: misses >= 2 }
    misses = 0
    const field = screen.fields.find((f) => f.id === intent.fieldId)
    if (field && !question && !command && mode === 'do') {
      if (isProtected(field)) return { say: `${t('yourStep', ctx)} ${field.explain[ctx.lang]}`, highlight: field.id }
      const action = field.type === 'button' ? 'next' : field.type === 'upload' ? 'open_upload' : null
      if (action && !Object.keys(drafts).length) return propose({ fieldId: field.id, action }, ctx)!
      return prompt(ctx)
    }
    return { say: intent.say, highlight: intent.fieldId }
  }

  return {
    enter,
    choose,
    answer,
    hear,
    prompt,
    readTerms,
    get mode() {
      return mode
    },
    get waiting() {
      return pending.length > 0
    },
  }
}
