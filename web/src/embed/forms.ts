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
import { fill as words, isSecret, offerAnswer } from './siteVoice.ts'
import { FORM, GUIDE } from './strings.ts'

/** What Sathi should say next, and which element to light while saying it. `mine` marks a button only the customer presses. */
export interface Step { say: string; light?: string; mine?: boolean }
export interface Turn { steps: Step[]; end?: 'finished' | 'cancelled'; review?: true }
/** "do": Sathi fills what the customer says. "guide": the customer fills every box; Sathi lights and names them one at a time. */
export type Mode = 'do' | 'guide'
const said_ = (text: string) => text.toLowerCase().replace(/[.,!?।'’]/g, ' ').replace(/\s+/g, ' ').trim()
// At the read-back, or when asked what to change: everything is fine, so the form is done. Whole sentences only, so "not fine" is not caught.
const ALL_FINE = /^(?:(?:yes|ok(?:ay)?|no)\s+)*(?:(?:everything|all|it)(?: is| s)?(?: all)? (?:fine|good|correct|ok(?:ay)?|right)|all good|looks (?:good|fine)|nothing(?: to change)?|no changes?|i (?:do not|don t) want to change(?: anything)?|(?:sab|sob|shob)(?: kuch)? (?:theek|thik|sahi)(?: hai| ache| achhe)?|सब(?: कुछ)? (?:ठीक|सही)(?: है)?|कुछ (?:नहीं|भी नहीं) बदलना|(?:मुझे )?बदलना नहीं(?: है| चाहता| चाहती)?|সব ঠিক(?: আছে)?|(?:না\s+)?(?:আমি )?(?:কিছু )?(?:পরিবর্তন|change)(?: করতে)? (?:চাই না|চাইনা)|কিছু (?:বদলাতে|পরিবর্তন করতে) (?:হবে|চাই) না|ਸਭ ਠੀਕ(?: ਹੈ)?|सब कुछ ठीक है|सब सही है|कुछ नहीं बदलना|সব ঠিক আছে|সবকিছু ঠিক আছে|কিছু বদলাতে হবে না|सर्व ठीक आहे|सगळं ठीक आहे|काही बदलायचं नाही|ਸਭ ਸਹੀ ਹੈ|ਸਭ ਕੁਝ ਠੀਕ ਹੈ|ਕੁਝ ਨਹੀਂ ਬਦਲਣਾ|બધું બરાબર છે|બધું ઠીક છે|કંઈ બદલવું નથી|ସବୁ ଠିକ୍ ଅଛି|ସବୁ ଠିକ ଅଛି|କିଛି ବଦଳାଇବାକୁ ନାହିଁ|எல்லாம் சரி|எல்லாம் சரியாக உள்ளது|எதையும் மாற்ற வேண்டாம்|అంతా సరిగ్గా ఉంది|అన్నీ బాగున్నాయి|ఏమీ మార్చవద్దు|ಎಲ್ಲಾ ಸರಿಯಾಗಿದೆ|ಎಲ್ಲವೂ ಸರಿ|ಏನೂ ಬದಲಾಯಿಸಬೇಡಿ|എല്ലാം ശരിയാണ്|എല്ലാം ശരി|ഒന്നും മാറ്റേണ്ട|سب ٹھیک ہے|کچھ نہیں بدلنا)$/u
// "Leave this one": in the words people use for it, so it is never typed into the box.
const SKIP = /^(?:(?:please|ok(?:ay)?|no)\s+)*(?:skip(?: (?:it|this(?: one)?))?|leave (?:it|this)(?: (?:empty|blank))?|leave it|nothing|none|not (?:needed|required)|no need|next one|(?:kuch|kichu) (?:nahi|nahin|nei)|chhod(?: ?do| dijiye)|कुछ (?:नहीं|भी नहीं)(?: है)?|छोड़ (?:दो|दीजिए|दें)|रहने (?:दो|दीजिए)|ज़रूरत नहीं|(?:কিছু|কিছুই) (?:নেই|না)|বাদ (?:দিন|দাও)|দরকার নেই|থাক|ਕੁਝ ਨਹੀਂ|ਛੱਡ (?:ਦਿਓ|ਦੋ)|छोड़ें|छोड़िए|इसे छोड़ दो|कोई नहीं|खाली रखो|खाली रहने दो|ছেড়ে দিন|ছেড়ে দাও|ফাঁকা রাখুন|লাগবে না|কিছু নাই|वगळा|सोडून द्या|काही नाही|रिकामे ठेवा|नको|ਰਹਿਣ ਦਿਓ|ਰਹਿਣ ਦੇ|ਖਾਲੀ ਰੱਖੋ|ਕੋਈ ਨਹੀਂ|છોડો|છોડી દો|કંઈ નહીં|ખાલી રાખો|રહેવા દો|ଛାଡ଼ନ୍ତୁ|ଛାଡି ଦିଅନ୍ତୁ|କିଛି ନାହିଁ|ଖାଲି ରଖନ୍ତୁ|தவிர்|தவிர்க்கவும்|விட்டுவிடுங்கள்|எதுவும் இல்லை|ஒன்றும் இல்லை|வேண்டாம்|వదిలేయండి|వదిలేయి|ఏమీ లేదు|వద్దు|ఖాళీగా ఉంచండి|ಬಿಟ್ಟುಬಿಡಿ|ಬಿಡಿ|ಏನೂ ಇಲ್ಲ|ಬೇಡ|ಖಾಲಿ ಬಿಡಿ|ഒഴിവാക്കുക|ഒഴിവാക്കൂ|വിട്ടേക്കൂ|ഒന്നുമില്ല|വേണ്ട|چھوڑ دیں|چھوڑ دو|کچھ نہیں|رہنے دیں|خالی رکھیں)$/u
const NONE = /^(?:0+|zero|none|nil|no|nothing|no emis?|(?:kuch )?nahi|कुछ नहीं|नहीं|शून्य|কিছু (?:নেই|না)|নেই|শূন্য|कुछ नहीं|কিছু নেই|নেই|काही नाही|नाही|ਕੁਝ ਨਹੀਂ|ਨਹੀਂ|કંઈ નહીં|નથી|କିଛି ନାହିଁ|ନାହିଁ|எதுவும் இல்லை|இல்லை|ఏమీ లేదు|లేదు|ಏನೂ ಇಲ್ಲ|ಇಲ್ಲ|ഒന്നുമില്ല|ഇല്ല|کچھ نہیں|نہیں)$/iu
const INDIC_ZERO = [0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0b66, 0x0be6, 0x0c66, 0x0ce6, 0x0d66]
const western = (text: string) => text.replace(/\p{Nd}/gu, (d) => { const code = d.codePointAt(0)!; const zero = INDIC_ZERO.find((z) => code >= z && code <= z + 9); return zero === undefined ? d : String(code - zero) })
/** Months said the way people say them: 42 is "3 years 6 months". */
export function yearsMonths(months: number, lang: Lang): string {
  const y = Math.floor(months / 12)
  const m = months % 12
  const words = lang === 'hi' ? [y ? `${y} साल` : '', m ? `${m} महीने` : ''] : [y ? `${y} ${y === 1 ? 'year' : 'years'}` : '', m ? `${m} ${m === 1 ? 'month' : 'months'}` : '']
  return words.filter(Boolean).join(' ')
}
const isTenure = (field: SiteField) => /-ten$/.test(field.selector) && Boolean(field.options?.every((o) => Number(o.value) > 0))
// An amount of money is grouped the Indian way (5,50,000); a PIN code or cheque number is left as it is.
const MONEY = /amount|income|emi|price|fees|value|target|instalment|limit|राशि|आय|कीमत|शुल्क|किस्त/i
const grouped = (field: SiteField, value: string) => (field.type === 'number' && MONEY.test(`${field.label.en} ${field.label.hi}`) && /^\d{6,}$/.test(value) ? Number(value).toLocaleString('en-IN') : value)
// Words in a choice's name that say nothing about which choice is meant.
const FILLER = new Set(['to', 'of', 'the', 'a', 'an', 'my', 'and', 'or', 'only', 'at', 'on', 'in', 'it', 'for', 'से', 'का', 'की', 'के', 'में', 'को', 'दें'])

const MOST = 1e10
// "My name is", "it is", "the purpose is", "call me", "for" in front of a spoken answer; and in Hindi "मेरा नाम" in front of it.
const LEAD = /^(?:(?:(?:the|my|his|her)\s+)?name\s+(?:will|would|should|shall)\s+be\s+|(?:naam|nam)(?:ta|ti)?\s+(?:hobe|hoga|rahega|likho|likhiye)\s+|(?:নামটা|নামটি|নাম)\s+(?:হবে|হল|হলো|লিখুন|লেখো)\s+|(?:नाम)\s+(?:होगा|रहेगा|लिखो|लिखिए)\s+|(?:put|write|enter)\s+|(?:my|the|its?|this|that)\s+(?:[a-z]+\s+){0,2}?(?:is|are)\s+|it's\s+|i\s+am\s+|i'm\s+|call me\s+|for\s+|(?:मेरा|मेरी|इसका|इसकी)\s+\S+\s+|(?:नाम|मकसद)\s+)/iu
/** A box's name in the middle of an English sentence: "Loan type" reads as "loan type", "PIN code" and "EMI" stay as they are. */
export const midSentence = (name: string) => name.replace(/^\p{Lu}(?=\p{Ll})/u, (first) => first.toLowerCase())
// Asking to return to an earlier box. "Previous" means the one just before; a change word needs the box's name.
const PREVIOUS = /^(?:(?:please|sathi|no)\s+)*(?:go back(?: one)?|back|previous(?: (?:one|box|field|question))?|(?:the )?last (?:one|box|field|question)|go to (?:the )?previous(?: (?:one|box|field|question))?|undo(?: that)?|peeche(?: (?:jao|chalo|jaiye))?|piche(?: (?:jao|chalo|jaiye))?|wapas(?: (?:jao|chalo|jaiye))?|pichla(?: wala)?|पीछे(?: (?:जाओ|चलो|जाइए))?|वापस(?: (?:जाओ|चलो|जाइए))?|पिछला(?: (?:वाला|सवाल|खाना|डिब्बा))?)(?:\s+please)?$/
const CHANGE = /\b(?:change|edit|correct|fix|redo|update|go back to|back to|wrong|badlo|badal|badalna|sudhar|galat)\b|बदल|सुधार|गलत|वापस|पीछे/
const spokenPlain = (text: string) => text.toLowerCase().replace(/[.,!?।'’]/g, ' ').replace(/\s+/g, ' ').trim()
/** True when the words ask to go back or change something, so they are never written into a box. */
export const wantsEdit = (text: string) => PREVIOUS.test(spokenPlain(text)) || CHANGE.test(spokenPlain(text))
const label = (field: SiteField, phrases = field.phrases): Phrases => ({ hi: [field.label.hi, ...(phrases?.hi ?? [])], en: [field.label.en, ...(phrases?.en ?? [])] })

export function startForm(pack: Pack, form: SiteForm, lang: () => Lang, find: (selector: string) => Box | null, mode: Mode = 'do') {
  const protect = pack.site?.protect ?? []
  const said = (text: { hi: string; en: string }, extra: Record<string, string> = {}) => words(text[lang()], extra)
  const secretSay = () => pack.ui.bvSecret[lang()]
  const original = new Map<string, string>()
  const shown = new Map<string, string>()
  // Boxes the customer filled by hand: not asked again, read back with the rest, and never put back by "cancel".
  const done = new Set<string>()
  let phase: 'questions' | 'confirming' | 'changing' = 'questions'
  let at = 0
  let tries = 0
  // When one box is changed after the read-back, only that one is asked again.
  let again: SiteField | null = null

  const refusals: Step[] = []
  // A box the page does not show yet (the car's price, once "car loan" is chosen) is kept, and asked only if it is there when its turn comes.
  const boxes = form.fields.filter((field) => {
    const box = find(field.selector)
    if (box && refuses(box, protect)) refusals.push({ say: said(FORM.refused, { label: field.label[lang()] }), light: field.selector })
    return !box || !refuses(box, protect)
  })
  // Boxes already filled when Sathi came to them: said once, so nothing looks ignored.
  const told = new Set<string>()

  /** The pack's choices that the box on the page offers right now (a loan's tenures depend on its type). */
  const choicesOf = (field: SiteField) => {
    const box = find(field.selector)
    const here = box?.options ? new Set(Array.from(box.options, (o) => o.value)) : null
    return (field.options ?? []).filter((o) => !here || here.has(o.value))
  }

  const ask = (field: SiteField, retry = false): Step => {
    const list = choicesOf(field)
    let options = list.map((o) => (isTenure(field) ? yearsMonths(Number(o.value), lang()) : o.label[lang()])).join(', ')
    // A long list of tenures is not read out: the two ends and one example say it.
    if (isTenure(field) && list.length > 6) {
      const [from, to] = [list[0], list[list.length - 1]].map((o) => yearsMonths(Number(o.value), lang()))
      // The example is one this loan really offers, one with odd months when there is one.
      const example = yearsMonths(Number((list.find((o) => Number(o.value) % 12) ?? list[Math.floor(list.length / 2)]).value), lang())
      options = lang() === 'hi' ? `${from} से ${to} तक, जैसे ${example}` : `anything from ${from} to ${to}, for example ${example}`
    }
    const name = lang() === 'en' ? midSentence(field.label.en) : field.label.hi
    const choice = field.type === 'select' && options
    const text = mode === 'guide' ? said(choice ? GUIDE.choice : GUIDE.field, { label: field.label[lang()], options })
      : choice ? said(FORM.askChoice, { label: name, options }) : said(retry ? FORM.askAgain : FORM.ask, { label: name })
    return { say: text, light: field.selector }
  }
  /** Not Sathi's to ask for: filled by the customer just now, or a required choice already made (a loan type picked by tapping its card). */
  const settled = (field: SiteField) => {
    const box = find(field.selector)
    // A box that is not on the page, or not showing (a guardian for an adult nominee), is not asked.
    if (!box || box.closest?.('[hidden]') || refuses(box, protect)) return true
    return done.has(field.selector) || Boolean(box && field.required && field.type === 'select' && current(box) && !refuses(box, protect))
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
    again = null
    tries = 0
    if (mode === 'guide') return { steps: [{ say: said(GUIDE.done), light: form.submit, mine: true }], end: 'finished' }
    // The page may have emptied a box since it was answered (a new loan type clears the amount): ask for it again.
    const emptied = boxes.findIndex((field) => field.required && (done.has(field.selector) || shown.has(field.selector)) && find(field.selector) && !current(find(field.selector)!))
    if (emptied >= 0) {
      done.delete(boxes[emptied].selector)
      shown.delete(boxes[emptied].selector)
      phase = 'questions'
      at = emptied
      return { steps: [ask(boxes[at])] }
    }
    phase = 'confirming'
    // What is read back is what the box holds now. A box that is secret or locked is never read.
    const filled = boxes.flatMap((field) => {
      const box = find(field.selector)
      if (!box || refuses(box, protect) || !(shown.has(field.selector) || settled(field)) || !current(box)) return []
      const value = current(box)
      return [{ field, value: readAs(field, value) }]
    })
    return {
      review: true,
      steps: [
        { say: said(FORM.review) },
        ...filled.map(({ field, value }) => ({ say: said(FORM.item, { label: field.label[lang()], value }), light: field.selector })),
        { say: said(FORM.confirm) },
      ],
    }
  }

  function next(): Turn {
    if (again) return review()
    const filled: Step[] = []
    while (at < boxes.length && (settled(boxes[at]) || shown.has(boxes[at].selector))) {
      const field = boxes[at++]
      const box = find(field.selector)
      const value = box && !box.closest?.('[hidden]') && !refuses(box, protect) ? current(box) : ''
      if (mode !== 'do' || !value || done.has(field.selector) || shown.has(field.selector) || told.has(field.selector)) continue
      told.add(field.selector)
      const name = lang() === 'en' ? midSentence(field.label.en) : field.label.hi
      filled.push({ say: said(FORM.already, { label: name, value: readAs(field, value) }), light: field.selector })
    }
    if (at >= boxes.length) {
      const rest = review()
      return { ...rest, steps: [...filled, ...rest.steps] }
    }
    tries = 0
    return { steps: [...filled, ask(boxes[at])] }
  }

  /** The value the words give this box and the way it is read back, or null. */
  function understand(field: SiteField, text: string): { value: string; shown: string } | null {
    if (field.type === 'number') {
      const amount = /^(?:0+|zero|शून्य|শূন্য)$/i.test(said_(western(text))) ? 0 : parseAmount(plain(text))
      return amount !== null && Number.isInteger(amount) && amount >= 0 && amount < MOST ? { value: String(amount), shown: grouped(field, String(amount)) } : null
    }
    if (field.type === 'select') {
      const option = choose(field, text)
      return option ? { value: option.value, shown: readAs(field, option.value) } : null
    }
    const value = plain(text, field.selector.slice(1)).replace(LEAD, '').replace(/(?:\s+(?:है|हैं|हूँ|हूं))?[\s.,!?।]*$/u, '').trim().slice(0, 80)
    return value ? { value, shown: value } : null
  }

  /** What a box's value is called when read back. */
  const readAs = (field: SiteField, value: string) => (isTenure(field) && Number(value) > 0 ? yearsMonths(Number(value), lang()) : field.options?.find((o) => o.value === value)?.label[lang()] ?? grouped(field, value))

  /** Which choice the words mean: its whole name, else a word only its name has ("personal", "कार"), or a number of months or years. */
  function choose(field: SiteField, text: string) {
    const options = choicesOf(field)
    const said = normalize(text)
    if (isTenure(field)) {
      // "3 years 6 months", "साढ़े" aside, in any of the scripts' digits.
      const heard = western(text)
      const years = Number(/(\d+)\s*(?:years?|yrs?|saal|sal|साल|वर्ष|বছর|ਸਾਲ)/i.exec(heard)?.[1] ?? 0)
      const months = Number(/(\d+)\s*(?:months?|mahine|महीने|महीना|মাস|ਮਹੀਨੇ)/i.exec(heard)?.[1] ?? 0)
      const exact = years || months ? options.find((o) => o.value === String(years * 12 + months)) : undefined
      if (exact) return exact
    }
    const number = parseAmount(plain(text))
    if (number !== null) {
      const years = /\b(?:years?|saal)\b|साल|वर्ष/i.test(text)
      const exact = options.find((o) => o.value === String(years ? number * 12 : number))
      if (exact) return exact
    }
    const names = options.map((o) => [o.label.hi, o.label.en, ...(o.phrases?.hi ?? []), ...(o.phrases?.en ?? [])])
    const parts = names.map((list) => new Set(list.flatMap((n) => normalize(n).split(' ')).filter((w) => w && !FILLER.has(w))))
    const ranked = options.map((option, i) => {
      const own = [...parts[i]].filter((w) => parts.every((other, j) => j === i || !other.has(w)))
      const points = Math.max(100 * score(said, { hi: names[i], en: [] }), score(said, { hi: own, en: [] }), normalize(option.value) === said ? 1000 : 0)
      return { option, points }
    }).filter((o) => o.points).sort((a, b) => b.points - a.points)
    // Two choices fitting equally well is no answer.
    return ranked[0] && ranked[0].points !== ranked[1]?.points ? ranked[0].option : null
  }

  /** The box whose name was said, or null. */
  const named = (text: string) => {
    const said = normalize(text)
    const [best] = boxes.map((field) => ({ field, points: score(said, label(field)) })).filter((b) => b.points).sort((a, b) => b.points - a.points)
    return best?.field ?? null
  }

  function begin(): Turn {
    if (!boxes.some((field) => find(field.selector))) return { steps: [{ say: said(FORM.missing) }], end: 'cancelled' }
    const first = next()
    return { ...first, steps: [{ say: said(mode === 'guide' ? GUIDE.start : FORM.start) }, ...refusals, ...first.steps] }
  }

  /** Goes past the box being asked and asks the next one. */
  const pass = (): Turn => {
    if (!again) at++
    const rest = next()
    return { ...rest, steps: [{ say: said(FORM.skipped) }, ...rest.steps] }
  }

  /** The customer filled or chose a box on the page themselves. Returns what to say next when it was the box being asked, else null. */
  function touched(selector: string): Turn | null {
    const field = boxes.find((f) => f.selector === selector)
    const box = field && find(selector)
    if (!field || !box || !current(box)) return null
    // Their own entry: "cancel" must not undo it.
    original.delete(selector)
    done.add(selector)
    if (phase !== 'questions' || (again ?? boxes[at])?.selector !== selector) return null
    if (!again) at++
    return next()
  }

  /** Asks an earlier box again; the boxes already answered after it are not asked twice. Null when there is none before this one. */
  function back(): Turn | null {
    const from = phase === 'questions' ? boxes.indexOf(again ?? boxes[at]) : boxes.length
    for (let i = from - 1; i >= 0; i--) {
      const box = find(boxes[i].selector)
      if (!box || box.closest?.('[hidden]') || refuses(box, protect)) continue
      shown.delete(boxes[i].selector)
      done.delete(boxes[i].selector)
      phase = 'questions'
      again = null
      at = i
      tries = 0
      return { steps: [ask(boxes[i])] }
    }
    return null
  }

  /** "Change the amount", "amount to three lakh": go to that box, or fill it at once when the new value was said too. */
  function change(field: SiteField, text: string): Turn {
    const was = phase
    const box = find(field.selector)
    const got = mode === 'do' && field.type !== 'text' ? understand(field, text) : null
    tries = 0
    if (got && box) {
      if (!original.has(field.selector)) original.set(field.selector, current(box))
      if (put(box, got.value, protect)) {
        shown.set(field.selector, got.shown)
        done.delete(field.selector)
        const item = { say: said(FORM.item, { label: field.label[lang()], value: got.shown }), light: field.selector }
        const rest = was === 'questions' ? next() : review()
        return { ...rest, steps: [item, ...rest.steps] }
      }
    }
    shown.delete(field.selector)
    done.delete(field.selector)
    if (was === 'questions') {
      again = null
      at = boxes.indexOf(field)
    } else {
      phase = 'questions'
      again = field
    }
    return { steps: [ask(field)] }
  }

  /** A choice named before any question was asked ("a car loan"): picks it and carries on from there. Null when no box offers it. */
  function pick(text: string): Turn | null {
    const field = boxes.find((f) => f.type === 'select' && find(f.selector) && choose(f, text))
    return field ? change(field, text) : null
  }

  function hear(text: string): Turn {
    if (score(normalize(text), pack.commands.cancel)) return stop(FORM.cancelled)
    if (isSecret(pack, text)) return { steps: [{ say: secretSay() }, ...(phase === 'questions' ? [ask(again ?? boxes[at], true)] : [])] }
    if (wantsEdit(text)) {
      const field = named(text)
      if (field && find(field.selector)) return change(field, text)
      if (PREVIOUS.test(spokenPlain(text))) return back() ?? { steps: [ask(again ?? boxes[at] ?? boxes[0], true)] }
    }

    if (phase === 'confirming' || phase === 'changing') {
      if (ALL_FINE.test(said_(text))) return { steps: [{ say: said(FORM.finished), light: form.submit, mine: true }], end: 'finished' }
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
      const asked = phase === 'changing'
      phase = 'changing'
      return { steps: [{ say: said(asked ? FORM.notSure : FORM.whichChange) }] }
    }

    const field = again ?? boxes[at]
    // "None" to "how much do you pay in EMIs" is an answer, not a wish to skip.
    if (field.type === 'number' && /emi/i.test(field.label.en) && NONE.test(said_(western(text)))) text = 'zero'
    if (SKIP.test(said_(text)) || FORM.skipWords[lang()].some((word) => normalize(text) === normalize(word))) {
      return field.required ? { steps: [{ say: said(FORM.needed) }, ask(field)] } : pass()
    }
    // While guiding, naming a choice in a drop-down is still an instruction to pick it.
    if (mode === 'guide' && !(field.type === 'select' && choose(field, text))) {
      if (offerAnswer(pack, text) !== 'do') return { steps: [{ say: said(GUIDE.hint) }, ask(field)] }
      mode = 'do'
      return { steps: [ask(field)] }
    }
    const got = understand(field, text)
    const box = find(field.selector)
    if (!got || !box) {
      if (++tries < 2) return { steps: [ask(field, true)] }
      // Asked twice: a box that is not required is left as it was; a required one is handed to the customer, and nothing is undone.
      if (field.required) return (tries = 0), { steps: [{ say: said(FORM.gaveUp), light: field.selector }] }
      return pass()
    }
    if (!original.has(field.selector)) original.set(field.selector, current(box))
    // put() refuses a box that has become a secret since the form began; then it is left alone and the next one is asked.
    const written = put(box, got.value, protect)
    if (written) shown.set(field.selector, got.shown), done.delete(field.selector)
    if (!again) at++
    const rest = next()
    return written ? rest : { ...rest, steps: [{ say: said(FORM.refused, { label: field.label[lang()] }), light: field.selector }, ...rest.steps] }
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
    pick,
    /** True while the box being asked takes words (an address, a name). */
    textBox: () => phase === 'questions' && (again ?? boxes[at])?.type === 'text',
    /** The box of words being asked for, when its answer is Sathi's to fill. */
    asked: () => (mode === 'do' && phase === 'questions' && (again ?? boxes[at])?.type === 'text' ? (again ?? boxes[at])!.selector : null),
    /** True when the words can be taken for the box being asked (or nothing is being asked), so they need no other reading. */
    takes: (text: string) => phase !== 'questions' || Boolean(understand(again ?? boxes[at], text)),
    /** True for words that steer the form (skip, none, all fine, cancel): never an answer to write. */
    isCommand: (text: string) => SKIP.test(said_(text)) || NONE.test(said_(text)) || ALL_FINE.test(said_(text)) || score(normalize(text), pack.commands.cancel) > 0 || wantsEdit(text),
    back,
    repeat,
    touched,
    mode: () => mode,
    /** The card was closed: every box goes back as it was, with nothing said. */
    cancel: () => restore(),
  }
}
export type Flow = ReturnType<typeof startForm>
