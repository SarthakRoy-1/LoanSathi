// The journey pack contract shared by the bank screens and the Sathi widget.
export const LANGS = ['hi', 'en', 'bn'] as const
export type Lang = (typeof LANGS)[number]
export type Text = Record<Lang, string>

export const ACTIONS = ['fill', 'select', 'scroll', 'open_upload', 'next'] as const
const TYPES = ['text', 'number', 'select', 'checkbox', 'upload', 'button', 'info'] as const
export const KFS_KEYS = ['emi', 'interestRate', 'apr', 'processingFee', 'gst', 'amountReceived', 'totalPayable'] as const

export type Phrases = Record<Lang, string[]>
export const COMMANDS = ['step', 'fees', 'help', 'question', 'doMode', 'guideMode', 'undo'] as const

export interface Field {
  id: string
  selector: string
  type: (typeof TYPES)[number]
  protected: boolean
  actions: (typeof ACTIONS)[number][]
  label: Text
  explain: Text
  options?: { value: string; label: Text; phrases?: Phrases }[]
  /** Words that come just before a spoken value, e.g. "my name is". */
  capture?: Phrases
  phrases: Phrases
  min?: number
  max?: number
  pattern?: string
  value?: string
}

export interface Screen {
  id: string
  title: Text
  explain: Text
  fields: Field[]
}

export interface Offer {
  amount: number
  tenureMonths: number
  kfs: Record<(typeof KFS_KEYS)[number], number>
}

export interface Pack {
  app: string
  helpline: string
  languages: Text
  ui: Record<string, Text>
  commands: Record<(typeof COMMANDS)[number], Phrases>
  screens: Screen[]
  offers: Offer[]
}

/** Returns a list of problems; an empty list means the pack is safe to use. */
export function validatePack(pack: Pack): string[] {
  const errors: string[] = []
  const text = (value: Text | undefined, where: string) => {
    for (const lang of LANGS) if (!value?.[lang]?.trim()) errors.push(`${where}: missing ${lang} text`)
  }
  const phrases = (value: Phrases | undefined, where: string) => {
    for (const lang of LANGS) if (!value?.[lang]?.some((p) => p.trim())) errors.push(`${where}: missing ${lang} phrases`)
  }
  if (!pack?.screens?.length || !pack.offers?.length || !pack.ui) return ['pack needs ui, screens and offers']

  for (const [key, value] of Object.entries(pack.ui)) text(value, `ui.${key}`)
  for (const key of COMMANDS) phrases(pack.commands?.[key], `commands.${key}`)
  const ids = new Set<string>()
  for (const screen of pack.screens) {
    text(screen.title, `${screen.id}.title`)
    text(screen.explain, `${screen.id}.explain`)
    if (screen.fields.filter((f) => f.type === 'button').length !== 1) errors.push(`${screen.id}: needs exactly one button`)
    for (const field of screen.fields) {
      if (ids.has(field.id)) errors.push(`${field.id}: duplicate id`)
      ids.add(field.id)
      if (field.selector !== `#${field.id}`) errors.push(`${field.id}: selector must be #${field.id}`)
      if (!TYPES.includes(field.type)) errors.push(`${field.id}: unknown type`)
      if (field.actions.some((a) => !ACTIONS.includes(a))) errors.push(`${field.id}: unknown action`)
      if (field.protected !== false && field.actions.length) errors.push(`${field.id}: protected fields cannot have actions`)
      text(field.label, `${field.id}.label`)
      text(field.explain, `${field.id}.explain`)
      phrases(field.phrases, field.id)
      if (field.type === 'select' && !field.options?.length) errors.push(`${field.id}: needs options`)
      for (const option of field.options ?? []) text(option.label, `${field.id}.${option.value}`)
    }
  }

  const values = (id: string) =>
    pack.screens.flatMap((s) => s.fields).find((f) => f.id === id)?.options?.map((o) => o.value) ?? []
  for (const amount of values('loan_amount'))
    for (const tenure of values('tenure'))
      if (!findOffer(pack, amount, tenure)) errors.push(`no offer for ${amount} over ${tenure} months`)
  for (const offer of pack.offers)
    for (const key of KFS_KEYS) if (!Number.isFinite(offer.kfs?.[key])) errors.push(`offer ${offer.amount}: missing ${key}`)
  return errors
}

export function findOffer(pack: Pack, amount: string, tenure: string): Offer | undefined {
  return pack.offers.find((o) => String(o.amount) === amount && String(o.tenureMonths) === tenure)
}

/** Returns the ui string key describing why a value is not acceptable, or null. */
export function fieldError(field: Field, value: string): 'required' | 'invalid' | null {
  if (field.type === 'button' || field.type === 'info') return null
  const v = value.trim()
  if (!v) return 'required'
  if (field.type === 'checkbox') return v === 'yes' ? null : 'required'
  if (field.type === 'select') return field.options?.some((o) => o.value === v) ? null : 'invalid'
  if (field.type === 'number') {
    const n = Number(v)
    return Number.isInteger(n) && n >= (field.min ?? 0) && n <= (field.max ?? Infinity) ? null : 'invalid'
  }
  if (field.pattern && !new RegExp(`^(?:${field.pattern})$`).test(v)) return 'invalid'
  return v.length > 80 ? 'invalid' : null
}
