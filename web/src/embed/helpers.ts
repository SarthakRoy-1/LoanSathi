// Small spoken helpers that need no page and no model: slower, stop, wait, back, start again, louder, "I did not understand", a language.
// Each counts only when it is the whole sentence (after a polite lead such as "please"), so a real request is never taken for one.
export type Helper =
  | { kind: 'repeat'; slow: true }
  | { kind: 'stop' | 'wait' | 'back' | 'restart' | 'louder' }
  | { kind: 'lang'; code: 'hi' | 'en' }

/** Lower case, no nukta dots (the same word is written both ways), no punctuation. */
const plain = (text: string) => text.toLowerCase().normalize('NFC').replace(/़/g, '').replace(/[.,!?।'’"]/g, ' ').replace(/\s+/g, ' ').trim()
const LEAD = /^(?:(?:ok(?:ay)?|sathi|साथी|please|plz|प्लीज|कृपया|जी|ji|hmm|sorry|so|तो)\s+)*(?:(?:can|could|would|will) you\s+)?(?:(?:please|kindly|plz|प्लीज|कृपया)\s+)*/
const TAIL = /(?:\s+(?:please|plz|sathi|साथी|जी|ji|प्लीज|कृपया|na|ना))+$/

const SLOW = /^(?:(?:speak|talk|say (?:it|that)|read (?:it|that)|go)\s+)?(?:(?:a )?(?:bit|little)\s+|more\s+|thoda\s+|thodi\s+|zara\s+|aur\s+)?(?:slow(?:ly|er)?(?:\s+down)?|slow bolo|(?:dheere|dhire|dhere|dhime)(?:\s+(?:bolo|boliye|boliyega|kaho|kahiye|padho|padhiye|batao|bataiye))?)$|^(?:(?:थोडा|जरा|और)\s+)?(?:धीरे|आहिस्ता|धीमे)(?:\s+(?:से\s+)?(?:बोलो|बोलिए|बोलिएगा|कहो|कहिए|बताओ|बताइए|पढो|पढिए))?$/
// "I did not understand": the last reply again, slowly.
const SIMPLER = /^(?:(?:i )?(?:did not|didn t|do not|don t|cannot|can t|could not|couldn t) (?:understand|follow|get)(?: (?:that|it|this))?|not clear|that is not clear|i am confused|(?:explain|say|tell)(?: (?:it|that|this))? (?:again )?(?:simply|in simple words|in simple language|more simply)|in simple (?:words|language)|simple words|samajh (?:nahi|nahin|nhi) (?:aaya|aya|aayi|ayi)|samajh mein (?:nahi|nahin) (?:aaya|aya)|samjha nahi|samjhi nahi|samajh nahi paya|aasan (?:bhasha|shabdon) mein|समझ नहीं आया|समझ में नहीं आया|समझ नहीं आई|समझा नहीं|समझी नहीं|समझ नहीं पाया|आसान (?:भाषा|शब्दों) में|सरल (?:भाषा|शब्दों) में|आसान भाषा में समझाओ|आसान भाषा में समझाइए)$/
const STOP = /^(?:stop(?: (?:it|that|talking|speaking|please))?|be quiet|quiet|silence|shut up|enough|that is enough|that s enough|no more|chup(?: (?:ho jao|raho|rahiye|karo|kijiye|kar))?|ruko|ruk jao|rukiye|bas|bas karo|bas kijiye|bas ho gaya|bas bas|rehne do|rahne do|रुको|रुकिए|रुक जाओ|रुक जाइए|चुप|चुप रहो|चुप रहिए|चुप हो जाओ|चुप करो|बस|बस करो|बस कीजिए|बस हो गया|बस बस|रहने दो)$/
const WAIT = /^(?:wait(?: (?:a|one|just a) (?:second|moment|minute|sec|min))?|wait (?:karo|kijiye)|hold on(?: a (?:second|moment|minute))?|hang on(?: a (?:second|moment|minute))?|(?:one|just a|give me a|let me think a) (?:second|moment|minute|sec|min)|ek (?:minute|min|second|sec|pal)(?: (?:ruko|rukiye|wait|thehro|thaharna))?|ruko (?:zara|jara|thoda)|thoda ruko|zara ruko|thehro|thaharo|एक (?:मिनट|सेकंड|पल|सेकेंड)(?: (?:रुको|रुकिए|रुकना|ठहरो))?|रुको जरा|जरा रुकिए|जरा रुको|थोडा रुको|थोडा रुकिए|ठहरो|ठहरिए|वेट करो)$/
const BACK = /^(?:go back|back|previous|previous page|go to (?:the )?previous page|take me back|one page back|go one page back|peeche(?: (?:jao|chalo|jaiye|le chalo))?|pichhe(?: (?:jao|chalo|jaiye))?|piche(?: (?:jao|chalo|jaiye))?|wapas(?: (?:jao|chalo|jaiye|le chalo))?|vapas(?: (?:jao|chalo|jaiye))?|पीछे(?: (?:जाओ|चलो|जाइए|ले चलो))?|वापस(?: (?:जाओ|चलो|जाइए|ले चलो))?|पिछला पेज|पिछले पेज पर(?: जाओ| जाइए| चलो)?|एक पेज पीछे)$/
const RESTART = /^(?:start (?:again|over|from (?:the )?(?:beginning|start|scratch))|restart|begin again|from the (?:beginning|start)|let s start (?:again|over)|do it again from the start|shuru se(?: (?:karo|kijiye|shuru karo|shuru kijiye))?|phir se shuru(?: karo| kijiye)?|dobara shuru(?: karo| kijiye)?|naye sire se(?: karo| shuru karo)?|शुरू से(?: (?:करो|कीजिए|शुरू करो|शुरू कीजिए))?|फिर से शुरू(?: करो| कीजिए)?|दोबारा शुरू(?: करो| कीजिए)?|नए सिरे से(?: करो| शुरू करो)?|शुरुआत से)$/
const LOUDER = /^(?:(?:speak|talk|say it) (?:louder|up)|louder|speak up|volume up|(?:increase|raise|turn up) (?:the )?volume|(?:i )?(?:can t|cannot|could not|couldn t) hear (?:you|anything|that)|too (?:quiet|low|soft)|(?:awaz|awaaz|aawaz) (?:badhao|badhaiye|tez karo|tez kijiye|kam hai|nahi aa rahi|nahin aa rahi|nahi aa rahi hai)|zor se(?: bolo| boliye)?|jor se(?: bolo| boliye)?|tez (?:bolo|boliye)|sunai nahi (?:de raha|de rahi|deta)|आवाज(?: बढाओ| बढाइए| तेज करो| तेज कीजिए| कम है| नहीं आ रही| नहीं आ रही है)|जोर से(?: बोलो| बोलिए)?|तेज बोलो|तेज बोलिए|सुनाई नहीं (?:दे रहा|दे रही|देता)(?: है)?)$/
const HINDI = /hindi|हिंदी|हिन्दी/
const ENGLISH = /english|अंग्रेजी|इंग्लिश/
const LANG = /^(?:(?:please )?(?:speak|talk|reply|answer|say it|continue|switch|change|chat)(?: it)?(?: in| to| into)? (?:hindi|english)|(?:in )?(?:hindi|english)|(?:hindi|english) (?:mein|me|main) (?:bolo|boliye|boliyega|baat karo|baat kijiye|batao|bataiye|jawab do|jawab dijiye|kaho|kahiye)|(?:हिंदी|हिन्दी|अंग्रेजी|इंग्लिश)(?: में)?(?: (?:बोलो|बोलिए|बोलिएगा|बात करो|बात कीजिए|बताओ|बताइए|जवाब दो|जवाब दीजिए|कहो|कहिए))?|(?:हिंदी|हिन्दी|अंग्रेजी|इंग्लिश) में)$/

const TABLE: [Helper, RegExp][] = [
  [{ kind: 'repeat', slow: true }, SLOW],
  [{ kind: 'repeat', slow: true }, SIMPLER],
  [{ kind: 'stop' }, STOP],
  [{ kind: 'wait' }, WAIT],
  [{ kind: 'back' }, BACK],
  [{ kind: 'restart' }, RESTART],
  [{ kind: 'louder' }, LOUDER],
]

/** The helper the whole sentence asks for, or null. */
export function helperAsk(text: string): Helper | null {
  const said = plain(text).replace(LEAD, '').replace(TAIL, '')
  const hit = TABLE.find(([, words]) => words.test(said))
  if (hit) return hit[0]
  if (LANG.test(said)) return { kind: 'lang', code: HINDI.test(said) ? 'hi' : 'en' }
  return null
}

/** The name in an answer to "what should I call you?": the name, '' when they would rather not say, or null when it is not an answer. */
export function nameFrom(text: string): string | null {
  const rest = text.trim().replace(/[.!,?।]+$/u, '')
    .replace(/^(?:(?:please\s+)?call me|my name is|i am|i'm|it is|it's|mera naam|मेरा नाम|मुझे)\s+/iu, '')
    .replace(/\s+(?:please|ji|जी)$/iu, '').replace(/\s+(?:hai|है|bolo|bulao|bulaiye|कहो|कहिए|बुलाओ|बुलाइए)$/iu, '').trim()
  if (/^(?:skip|no|nope|nothing|later|nahi|nahin|rehne do|रहने दो|रहने दें|नहीं)$/iu.test(rest)) return ''
  if (rest.length > 30 || !/^[\p{L}\p{M}]+(?: [\p{L}\p{M}]+){0,2}$/u.test(rest) || /^(?:yes|ok|okay|hello|hi|haan|हाँ|ठीक है|theek hai|thanks|thank you)$/iu.test(rest)) return null
  return rest
}

