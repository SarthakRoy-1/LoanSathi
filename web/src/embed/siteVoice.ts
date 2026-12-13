// Sathi on a bank's own site, with no keys: what was said becomes one of a few harmless replies.
// Nothing here touches the page. The panel opens a page, reads a figure or lights a button, and that is all it can do.
import { parseReply } from '../sathi/confirm.ts'
import { score } from '../sathi/match.ts'
import { normalize } from '../sathi/text.ts'
import { helperAsk } from './helpers.ts'
import { AROUND_CUES, CHAT, ABOUT_CUES, TOUR_CUES, WORDS } from './strings.ts'
import type { Lang, Pack, Phrases, SiteForm, SiteItem, SitePage } from '../journey.ts'

export type SiteReply =
  | { kind: 'say'; say: string; secret?: boolean; native?: Record<string, string> }
  /** Start the walkthrough. */
  | { kind: 'tour' }
  /** Say Sathi's last reply again. */
  | { kind: 'repeat'; slow?: boolean }
  /** Small helpers: stop talking, wait, go back, start again, "louder", switch language. They touch no page except going back in history. */
  | { kind: 'stop' | 'wait' | 'back' | 'restart' | 'louder' | 'forget' }
  | { kind: 'ask' }
  | { kind: 'lang'; code: string }
  | { kind: 'page'; page: SitePage }
  | { kind: 'read'; page: SitePage; item: SiteItem }
  | { kind: 'light'; page: SitePage; item: SiteItem }
  /** `mode` "do": the customer asked for it to be filled. Without it, Sathi asks whether to guide or to fill. */
  | { kind: 'form'; page: SitePage; form: SiteForm; mode?: 'do' }

/** The form behind a page: the one on it, else the application it leads to ("loans" has "apply-loan"). */
export const formFor = (pack: Pack, page?: string) => {
  const forms = pack.site?.forms ?? []
  // A pop-up form is not on the page until the customer opens it, so arriving on a page never offers it.
  const here = forms.filter((f) => !f.opener)
  return page ? here.find((f) => f.page === page) ?? here.find((f) => f.page === `apply-${page.replace(/s$/, '')}`) : undefined
}

// "Fill it for me" and "guide me" in the usual English, Hindi and Hinglish ways, on top of the pack's own commands.
const FILL_WORDS = /\bfill\b|\bdo (?:it|this) for me\b|भर\s?(?:दो|दीजिए|दीजिये|दें|दे)(?!\p{L})|(?:आप|तुम) (?:ही )?भर|\bbhar ?(?:do|dijiye|de|dena)\b|\b(?:aap|tum) (?:hi )?bhar/iu
const GUIDE_WORDS = /\bhow (?:do i|to|can i) fill\b|\bguide\b|\bshow me how\b|\bhelp me (?:to )?(?:fill|do)\b|\b(?:fill|do) it myself\b|\bmain khud\b|गाइड|रास्ता (?:दिखा|बता)|समझा(?:ओ|इए|ते)|बताते (?:जाओ|रहो|जाइए)|(?:मैं )?खुद (?:भर|कर)|\bbatate (?:jao|raho)\b|\bsamjha(?:o|iye)\b/iu

/** What the words answer to "shall I guide you, or fill it for you?": guide, do, no, yes (which is neither), or null for something else. */
export function offerAnswer(pack: Pack, text: string): 'guide' | 'do' | 'no' | 'yes' | null {
  const said = normalize(text)
  if (GUIDE_WORDS.test(text) || score(said, pack.commands.guideMode)) return 'guide'
  if (FILL_WORDS.test(text) || score(said, pack.commands.doMode)) return 'do'
  // A yes or no counts only as a short reply: "no, show my balance" is a new request.
  const reply = text.trim().split(/\s+/).length <= 3 ? parseReply(text) : null
  return reply === 'yes' || reply === 'no' ? reply : null
}

/** "Helpline: 1800..." for a label; a bank whose label is already a sentence ("...not a real number.") gets just the helpline text, not a doubled one with a stray ": ". */
export const helplineLine = (label: string, helpline: string) => (/[.!?।]\s*$/.test(label.trim()) ? helpline : `${label}: ${helpline}`)

/** Fills {name} places in a text from the pack. */
export const fill = (text: string, words: Record<string, string>) => text.replace(/\{(\w+)\}/g, (_, name) => words[name] ?? '')

/** The label counts as a phrase too, so a pack need not repeat it. */
const named = (label: { hi: string; en: string }, phrases?: Phrases): Phrases =>
  ({ hi: [label.hi, ...(phrases?.hi ?? [])], en: [label.en, ...(phrases?.en ?? [])] })

// Words that ask for a figure ("how much do I owe"): a figure then beats a page whose title was named too.
const CUES: Phrases = {
  en: ['how much', 'how many', 'what is', 'what s', 'what are', 'whats', 'tell me', 'owe', 'due', 'balance', 'outstanding', 'kitna', 'kitni', 'kitne'],
  hi: ['कितना', 'कितनी', 'कितने', 'बकाया', 'बैलेंस', 'क्या है', 'क्या हैं', 'बताओ', 'बताइए'],
}
export const asksForFigure = (said: string) => score(said, CUES) > 0

/** True when the words name a password, OTP or PIN. Such words are never sent to a server. */
export const isSecret = (pack: Pack, text: string) => score(normalize(text), pack.bankVoice.secret) > 0

const list = (items: { hi: string; en: string }[], lang: Lang, most: number) => items.slice(0, most).map((i) => i[lang]).join(', ')

/** What Sathi can do here, put together from the pack's own page and figure names. */
const about = (pack: Pack, lang: Lang): SiteReply => {
  const site = pack.site!
  // Bill figures repeat by the dozen, so the figures named are the first few distinct labels.
  return { kind: 'say', say: fill((site.forms?.length ? WORDS.about : WORDS.aboutNoForms)[lang], { pages: list(site.pages.map((p) => p.title), lang, 5), figures: list(site.readables.map((r) => r.label), lang, 3) }) }
}

/** What is here: the page the customer is on and the pages Sathi can open, from the pack's own names. */
const around = (pack: Pack, lang: Lang, here?: string): SiteReply => {
  const site = pack.site!
  const now = site.pages.find((p) => p.id === here)
  const pages = list(site.pages.filter((p) => !p.id.includes('-')).map((p) => p.title), lang, 10)
  return { kind: 'say', say: fill((now ? WORDS.around : WORDS.aroundNoHere)[lang], { here: now?.title[lang] ?? '', pages }) }
}

/** The same button or figure on the page the customer is on, when one there has the same name ("Apply now" on Home and on Loans). */
export function nearest(pack: Pack, reply: SiteReply | null, here?: string): SiteReply | null {
  if (!reply || (reply.kind !== 'light' && reply.kind !== 'read') || !here || reply.page.id === here) return reply
  const items = reply.kind === 'light' ? pack.site?.buttons ?? [] : pack.site?.readables ?? []
  const twin = items.find((i) => i.page === here && i.label.en === reply.item.label.en)
  const page = pack.site?.pages.find((p) => p.id === here)
  return twin && page ? ({ kind: reply.kind, page, item: twin } as SiteReply) : reply
}

/** The reply for what the language model chose. Only an id from the pack, "help" or "secret" counts; anything else is null. */
type Chat = keyof typeof CHAT
// Only when the whole sentence is small talk, so a real request that happens to say "thanks" is still done.
const SMALL_TALK: [Chat, RegExp][] = [
  ['how', /^(?:(?:hi|hello|hey|namaste) )?(?:sathi )?(?:how are you(?: doing)?|kaise ho|aap kaise (?:ho|hain)|कैसे हो|आप कैसे हैं)(?: sathi| साथी)?$/],
  ['hello', /^(?:hi|hello|hey|namaste|namaskar|good (?:morning|afternoon|evening)|नमस्ते|नमस्कार|हेलो|हाय)(?: sathi| साथी)?$/],
  ['thanks', /^(?:ok(?:ay)? )?(?:thank you|thanks|thank you so much|shukriya|dhanyavaad|धन्यवाद|शुक्रिया|थैंक यू)(?: (?:sathi|साथी|so much|very much))?$/],
  ['worried', /^(?:i am|i'm|im|i feel) (?:so |very |a bit )?(?:confused|worried|scared|stuck|lost|nervous)(?: .{0,20})?$|^(?:मुझे )?(?:डर लग रहा है|समझ नहीं आ रहा|कुछ समझ नहीं आ रहा|घबराहट हो रही है)$/],
  ['ok', /^(?:ok(?:ay)?|alright|all right|fine|got it|i see|theek hai|thik hai|ठीक है|ठीक|अच्छा ठीक है|समझ गया|समझ गई|samajh gaya|samajh gayi)(?: (?:sathi|साथी))?$/],
  ['bye', /^(?:ok(?:ay)? )?(?:bye|goodbye|bye bye|see you|अलविदा|बाय)(?: (?:sathi|साथी))?$/],
]
const chat = (key: Chat, lang: Lang): SiteReply => ({ kind: 'say', say: CHAT[key][lang] })
// Asking to hear the last reply again ("can you please repeat", "phir se bolo"). Only when it is the whole sentence.
const REPEAT_LEAD = /^(?:(?:ok(?:ay)?|sathi|साथी|please|प्लीज़?|कृपया|जी|hmm|sorry)\s+)*(?:(?:can|could|would|will) you\s+)?(?:(?:please|kindly|प्लीज़?|कृपया|zara|ज़रा|जरा)\s+)*/
const REPEAT_TAIL = /(?:\s+(?:please|plz|sathi|साथी|जी|ji|प्लीज़?|कृपया))+$/
const REPEAT_CORE = /^(?:repeat(?: (?:that|it|this|again|once more|one more time))?|repeat karo|repeat kijiye|(?:say|tell) (?:that |it |this )?(?:again|once more|one more time)|(?:say|tell) it once more|(?:once|one) more(?: time)?|once again|again|come again|pardon(?: me)?|what did you say|what was that|what did you just say|(?:i )?(?:did not|didn t|couldn t|could not) (?:get|catch|hear) (?:that|it)|(?:phir|fir) se(?: (?:bolo|boliye|boliyega|kaho|kahiye|batao|bataiye|bataiyega|sunao|suniye))?|dobara(?: (?:bolo|boliye|boliyega|kaho|kahiye|batao|bataiye|sunao|suniye))?|dubara(?: (?:bolo|boliye|kaho|batao))?|ek baar (?:phir|fir) se(?: (?:bolo|boliye|kaho|batao))?|kya kaha|kya bola|दोबारा(?: (?:बोलो|बोलिए|बोलिएगा|कहो|कहिए|बताओ|बताइए|सुनाओ|सुनाइए))?|दुबारा(?: (?:बोलो|बोलिए|कहो|बताओ))?|(?:फिर|फ़िर) से(?: (?:बोलो|बोलिए|बोलिएगा|कहो|कहिए|बताओ|बताइए|सुनाओ|सुनाइए))?|एक बार (?:फिर|फ़िर) से(?: (?:बोलो|बोलिए|कहो|बताओ))?|एक बार और(?: (?:बोलो|बोलिए|कहो|बताओ))?|क्या कहा|क्या बोला|रिपीट(?: (?:करो|करिए|कीजिए|कीजिये))?)$/
export const asksRepeat = (text: string): boolean => {
  const said = text.toLowerCase().replace(/[.,!?।'’]/g, ' ').replace(/\s+/g, ' ').trim()
  return REPEAT_CORE.test(said.replace(REPEAT_LEAD, '').replace(REPEAT_TAIL, ''))
}
// "Help" or "madad" alone asks what Sathi can do; the helpline is for asking for a number.
const ASKS_HELP = /^(?:(?:please )?help(?: me| karo| kijiye)?|(?:mujhe )?madad(?: karo| kijiye| chahiye)?|(?:मुझे )?मदद(?: करो| करें| कीजिए| चाहिए)?|(?:what|kya) (?:can|kar) (?:you do|sakte ho|sakti ho|sakte hain)|आप क्या कर सकते हैं|तुम क्या कर सकते हो)$/
const plainWords = (text: string) => text.toLowerCase().replace(/[.,!?।'’]/g, ' ').replace(/\s+/g, ' ').trim()
export const smallTalk = (text: string): Chat | null => {
  const said = text.toLowerCase().replace(/[.,!?।]/g, ' ').replace(/\s+/g, ' ').trim()
  return SMALL_TALK.find(([, words]) => words.test(said))?.[0] ?? null
}

/** The model's ids for the small helpers, each the same reply the keyless words give. */
const HELPER_IDS: Record<string, SiteReply> = {
  repeat: { kind: 'repeat' }, slower: { kind: 'repeat', slow: true }, simpler: { kind: 'repeat', slow: true },
  stop: { kind: 'stop' }, wait: { kind: 'wait' }, back: { kind: 'back' }, restart: { kind: 'restart' }, louder: { kind: 'louder' },
}

export function intentReply(pack: Pack, lang: Lang, intent: string, helpline: string, here?: string): SiteReply | null {
  if (Object.hasOwn(HELPER_IDS, intent)) return HELPER_IDS[intent]
  if (/^lang:[a-z]{2,3}$/.test(intent)) return { kind: 'lang', code: intent.slice(5) }
  // "Do it for me": the form on (or behind) the page the customer is looking at.
  const mine = intent === 'doit' ? formFor(pack, here) : undefined
  if (mine) {
    const reply = replyFor(pack, `form:${mine.id}`)
    return reply?.kind === 'form' ? { ...reply, mode: 'do' } : reply
  }
  if (intent.startsWith('chat:') && Object.hasOwn(CHAT, intent.slice(5))) return chat(intent.slice(5) as Chat, lang)
  if (intent === 'ask') return { kind: 'ask' }
  if (intent === 'secret') return { kind: 'say', say: pack.ui.bvSecret[lang], secret: true }
  if (intent === 'about' && pack.site) return about(pack, lang)
  if (intent === 'tour' && pack.site) return { kind: 'tour' }
  if (intent === 'around' && pack.site) return around(pack, lang, here)
  const asked = intent.startsWith('faq:') ? pack.site?.faq?.find((q) => q.id === intent.slice(4)) : undefined
  if (asked) return { kind: 'say', say: asked.answer[lang], native: asked.answers }
  if (intent === 'help') return { kind: 'say', say: helplineLine(pack.ui.helpline[lang], helpline) }
  return nearest(pack, replyFor(pack, intent), here)
}

// A polite lead or tail around a name ("please open", "kholo") does not make a request ambiguous.
const NAME_LEAD = /^(?:(?:please|plz|open|show me|show|go to|take me to|kholo|dikhao|खोलो|दिखाओ)\s+)+/
const NAME_TAIL = /(?:\s+(?:please|plz|kholo|kholiye|dikhao|dikhaiye|खोलो|खोलिए|दिखाओ|दिखाइए))+$/

// The few things customers ask all day, in English, Hindi and Hinglish. Only as the WHOLE sentence; anything around them goes to the model.
const COMMON_ASK = new RegExp(`^(?:please )?(?:${[
  '(?:(?:check|show|see|tell me)(?: me)? )?(?:my )?(?:account )?balance(?: please)?', 'what(?: is| s) my (?:account )?balance', 'how much money (?:do i have|is in my account)',
  '(?:mera |mere account ka )?(?:account )?balance(?: (?:dikhao|batao|bataiye|check karo|kitna hai))?', 'kitna balance hai', '(?:मेरा )?(?:खाते का )?बैलेंस(?: (?:दिखाओ|दिखाइए|बताओ|बताइए|कितना है))?',
  '(?:(?:show|see|check)(?: me)? )?(?:my )?(?:recent |last )?transactions', '(?:mere )?transactions (?:dikhao|batao)', '(?:मेरे )?(?:लेन देन|ट्रांज़ैक्शन|ट्रांजेक्शन)(?: (?:दिखाओ|दिखाइए|बताओ))?',
  '(?:(?:show|see)(?: me)? )?my cards?', '(?:mere )?cards? (?:dikhao|batao)', '(?:मेरे |मेरा )?कार्ड(?: (?:दिखाओ|दिखाइए))?',
  '(?:i (?:want|need) a loan|(?:show )?(?:my )?loans?)', '(?:mujhe )?loan (?:chahiye|dikhao)', '(?:मुझे )?लोन (?:चाहिए|दिखाओ|दिखाइए)',
  // "pay my bill" in English is left to the model: the pack's own matching can take it for another Pay button.
  'bill (?:pay karna hai|bharna hai|pay karo|bharo)', '(?:मुझे )?बिल (?:भरना है|जमा करना है|भरो)',
].join('|')})$`, 'u')

/**
 * True when the whole sentence is a known command, small talk, or exactly the name of a page, figure, button, form or question:
 * nothing to interpret, so the model is not asked. A name inside a longer sentence ("show me around all services") is NOT plain.
 */
export function isPlainAsk(pack: Pack, text: string): boolean {
  if (asksRepeat(text) || helperAsk(text) || smallTalk(text) || ASKS_HELP.test(plainWords(text)) || COMMON_ASK.test(plainWords(text))) return true
  const site = pack.site
  const said = normalize(text).replace(NAME_LEAD, '').replace(NAME_TAIL, '').trim()
  if (!site || !said) return false
  const named_ = [
    ...site.pages.map((p) => named(p.title, p.phrases)), ...site.readables.map((r) => named(r.label, r.phrases)), ...(site.buttons ?? []).map((b) => named(b.label, b.phrases)),
    ...(site.forms ?? []).filter((f) => f.label || f.phrases).map((f) => named(f.label ?? { hi: '', en: '' }, f.phrases)), ...(site.faq ?? []).map((q) => named(q.question, q.phrases)),
  ]
  return named_.some((p) => [...p.hi, ...p.en].some((phrase) => normalize(phrase) === said))
}

/** `here` is the page the bank's site is showing, so "do it for me" can mean the form on it. */
export function siteAsk(pack: Pack, lang: Lang, text: string, helpline: string, here?: string): SiteReply | null {
  const said = normalize(text)
  const site = pack.site
  if (!said || !site) return null
  if (score(said, pack.bankVoice.secret)) return { kind: 'say', say: pack.ui.bvSecret[lang], secret: true }
  if (asksRepeat(text)) return { kind: 'repeat' }
  const helper = helperAsk(text)
  if (helper) return helper
  if (ASKS_HELP.test(plainWords(text))) return about(pack, lang)
  const talk = smallTalk(text)
  if (talk) return chat(talk, lang)
  if (score(said, TOUR_CUES)) return { kind: 'tour' }
  if (score(said, AROUND_CUES)) return around(pack, lang, here)
  if (score(said, ABOUT_CUES)) return about(pack, lang)
  if (score(said, pack.commands.help)) return { kind: 'say', say: helplineLine(pack.ui.helpline[lang], helpline) }

  const page = (id: string) => site.pages.find((p) => p.id === id)!
  const forms = site.forms ?? []
  // A button is the most specific thing a person can ask for, then a figure, then a page. The longest matching phrase wins.
  // When the words ask for a figure ("how much do I owe"), a figure comes first, then a button, then a page.
  const figure = asksForFigure(said)
  const options: { points: number; rank: number; reply: SiteReply }[] = [
    ...(site.buttons ?? []).map((item) => ({ points: score(said, named(item.label, item.phrases)), rank: figure ? 2 : 3, reply: { kind: 'light', page: page(item.page), item } as SiteReply })),
    ...site.readables.map((item) => ({ points: score(said, named(item.label, item.phrases)), rank: figure ? 3 : 2, reply: { kind: 'read', page: page(item.page), item } as SiteReply })),
    ...forms.filter((f) => f.label || f.phrases).map((form) => ({ points: score(said, named(form.label ?? page(form.page).title, form.phrases)), rank: form.opener ? 0 : 4, reply: { kind: 'form', page: page(form.page), form } as SiteReply })),
    ...(site.faq ?? []).map((q) => ({ points: score(said, named(q.question, q.phrases)), rank: 5, reply: { kind: 'say', say: q.answer[lang], native: q.answers } as SiteReply })),
    ...site.pages.map((p) => ({ points: score(said, named(p.title, p.phrases)), rank: 1, reply: { kind: 'page', page: p } as SiteReply })),
  ]
  // On a tie, the one on the page the customer is looking at.
  const near = (o: { reply: SiteReply }) => Number('page' in o.reply && o.reply.page.id === here)
  const [best] = options.filter((o) => o.points).sort(figure ? (a, b) => b.rank - a.rank || b.points - a.points || near(b) - near(a) : (a, b) => b.points - a.points || b.rank - a.rank || near(b) - near(a))
  // "Do it for me" means the form named, else the one on (or behind) the page the customer is looking at.
  if (offerAnswer(pack, text) === 'do') {
    if (best?.reply.kind === 'form') return { ...best.reply, mode: 'do' }
    // A pop-up form ties with the button that opens it ("add payee"): asked to fill, the form is meant, not the page's own.
    const popped = best?.reply.kind === 'light' ? options.filter((o) => o.reply.kind === 'form' && o.reply.form.opener && o.points).sort((a, b) => b.points - a.points)[0] : undefined
    if (popped && popped.reply.kind === 'form' && popped.points >= best!.points * 0.8) return { ...popped.reply, mode: 'do' }
    // "Fill the loan form" on Home names only the page: its application is meant.
    // Words that name a button are about that button, not about whatever form is on this page.
    const mine = best?.reply.kind === 'light' ? undefined : (best?.reply.kind === 'page' ? formFor(pack, best.reply.page.id) : undefined) ?? formFor(pack, here)
    if (mine) return { kind: 'form', page: page(mine.page), form: mine, mode: 'do' }
  }
  // A button that only leads to a form ("Apply for a loan") loses to that form's own page when the words fit it as well: Sathi may open a page, not press.
  if (best?.reply.kind === 'light') {
    const opens = options.find((o) => o.reply.kind === 'page' && o.points >= best.points && forms.some((f) => !f.opener && f.page === (o.reply as { page: SitePage }).page.id))
    if (opens) return opens.reply
  }
  return nearest(pack, best?.reply ?? null, here)
}

/** A short name for a reply that needs a page, so it can be carried across a page load. Holds no speech. */
export const keyOf = (reply: SiteReply) =>
  !('page' in reply) ? '' : reply.kind === 'page' ? `page:${reply.page.id}` : reply.kind === 'form' ? `form:${reply.form.id}` : `${reply.kind}:${reply.item.selector}`

export function replyFor(pack: Pack, key: string): SiteReply | null {
  const site = pack.site
  const [kind, id] = key.split(':')
  if (!site || !id) return null
  const page = (name: string) => site.pages.find((p) => p.id === name)
  if (kind === 'form') {
    const form = site.forms?.find((f) => f.id === id)
    const where = form && page(form.page)
    return form && where ? { kind: 'form', page: where, form } : null
  }
  if (kind === 'page') {
    const found = page(id)
    return found ? { kind: 'page', page: found } : null
  }
  const item = (kind === 'light' ? site.buttons ?? [] : kind === 'read' ? site.readables : []).find((i) => i.selector === id)
  const where = item && page(item.page)
  return item && where ? ({ kind, page: where, item } as SiteReply) : null
}
