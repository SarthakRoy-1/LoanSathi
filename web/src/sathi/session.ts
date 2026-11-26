// The conversation: which mode, what was asked, and what is waiting for a "yes". No page access here.
import { fieldError, findOffer, KFS_KEYS } from '../journey.ts'
import type { Field, Lang, Pack, Screen } from '../journey.ts'
import { understand } from './brain.ts'
import { capture } from './capture.ts'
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
}

export interface Out {
  say: string
  highlight?: string
  act?: Act
  /** True when nothing was understood, so the widget can offer buttons. */
  failed?: boolean
}

type Pending = Extract<Verdict, { kind: 'confirm' }> & { screenId: string }

export function createSession(pack: Pack) {
  let mode: Mode = null
  let pending: Pending | undefined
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

  function propose(intent: Act, ctx: Context): Out | null {
    const verdict = guard(ctx.screen!, intent, mode)
    if (verdict.kind !== 'confirm') return null
    pending = { ...verdict, screenId: ctx.screen!.id }
    const label = verdict.field.label[ctx.lang]
    const say = verdict.value === undefined
      ? t('confirmPress', ctx, { field: label })
      : t('confirmFill', ctx, { field: label, value: shown(verdict.field, verdict.value, ctx) })
    return { say, highlight: verdict.field.id }
  }

  /** What to say about the next unfinished thing on this screen. */
  function prompt(ctx: Context): Out {
    const screen = ctx.screen!
    const field = screen.fields.find((f) => f.type !== 'info' && f.type !== 'button' && fieldError(f, ctx.values[f.id] ?? '') !== null)
      ?? screen.fields.find((f) => f.type === 'button')!
    const highlight = field.id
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
    pending = expected = undefined
    checking = false
    misses = 0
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
    const out = enter(ctx)
    return after(t(next === 'do' ? 'modeDo' : 'modeGuide', ctx), out)
  }

  /** The reply to "shall I?". Anything but a clear yes changes nothing. */
  function answer(yes: boolean, ctx: Context): Out {
    const waiting = pending
    pending = undefined
    if (!waiting) return { say: t('cancelled', ctx) }
    const act = { fieldId: waiting.field.id, action: waiting.action, value: waiting.value }
    // Checked again: the screen or mode may have changed since the question was asked.
    if (!yes || waiting.screenId !== ctx.screen?.id || guard(ctx.screen, act, mode).kind !== 'confirm')
      return { say: t('cancelled', ctx), highlight: waiting.field.id }
    expected = undefined
    return { say: t('done', ctx), highlight: act.fieldId, act }
  }

  function hear(text: string, ctx: Context): Out {
    const screen = ctx.screen
    if (!screen) return { say: t('doneText', ctx) }
    const said = normalize(text)
    const wantsDo = score(said, pack.commands.doMode)
    const wantsGuide = score(said, pack.commands.guideMode)

    if (pending) {
      const reply = parseReply(text)
      if (reply === 'yes') return answer(true, ctx)
      if (wantsGuide) return choose('guide', ctx)
      return answer(false, ctx)
    }
    if (wantsGuide > wantsDo) return choose('guide', ctx)
    if (wantsDo) return choose('do', ctx)
    // No clear choice means guiding, so a misheard answer never makes the app act.
    if (!mode) {
      mode = 'guide'
      const reply = hear(text, ctx)
      return after(t('modeGuide', ctx), reply.failed ? prompt(ctx) : reply)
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
      const change = capture(screen, ctx.lang, text, expected)
      if (change) {
        misses = 0
        const field = screen.fields.find((f) => f.id === change.fieldId)!
        return propose(change, ctx) ?? { say: field.explain[ctx.lang], highlight: field.id }
      }
    }

    const intent = understand(pack, screen, ctx.lang, ctx.values, text)
    if (!intent) return { say: t(++misses < 2 ? 'repeat' : 'noMatch', ctx), failed: misses >= 2 }
    misses = 0
    const field = screen.fields.find((f) => f.id === intent.fieldId)
    if (field && !question && !command && mode === 'do') {
      if (isProtected(field)) return { say: `${t('yourStep', ctx)} ${field.explain[ctx.lang]}`, highlight: field.id }
      const action = field.type === 'button' ? 'next' : field.type === 'upload' ? 'open_upload' : null
      if (action) return propose({ fieldId: field.id, action }, ctx)!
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
      return Boolean(pending)
    },
  }
}
