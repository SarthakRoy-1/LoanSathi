// Yes/no is decided here by keyword, never by a language model.
import { normalize } from './text.ts'

// A yes needs a yes word, and every other word must be harmless. One unknown word means it is not a yes.
// Each list covers English, Hindi and Bengali, including how one language's recogniser writes another's words.
const words = (...lists: string[]) => new Set(normalize(lists.join(' ')).split(' '))
const YES = words(
  'yes yess yeah yea yeh yah ya yep yup',
  'haan haa han haanji hanji हाँ हा हान हाँजी यस',
  'hyan hyaan হ্যাঁ হাঁ হা হ্যাঁজি ইয়েস',
)
const FILLER = words(
  'ok okay please sure sir madam do it that this go ahead put fill add confirm correct right absolutely definitely of course thanks thank you',
  'ji kar karo kijiye dijiye de bhar theek thik hai achha bilkul zaroor',
  'जी कर करो करें कीजिए कीजिये दो दें दीजिए दीजिये भर लिख लिखो लिखिए ठीक है सही अच्छा बिल्कुल बिलकुल ज़रूर अवश्य ओके प्लीज़ प्लीज सर मैडम भैया दीदी',
  'korun koro din dao জি আজ্ঞে করুন করো কর করে দিন দাও দিয়ে লিখুন লেখো ভরুন ভরে ঠিক আছে আচ্ছা অবশ্যই একদম ওকে প্লিজ স্যার ম্যাডাম দাদা দিদি',
)
// "Do it", clear enough in Hindi and Bengali without a yes word.
const PHRASES = new Set(
  [
    'kar do', 'kar dijiye', 'कर दो', 'कर दें', 'कर दीजिए', 'कर दीजिये', 'भर दो', 'भर दीजिए', 'लिख दो', 'लिख दीजिए',
    'করে দিন', 'করে দাও', 'ভরে দিন', 'ভরে দাও', 'লিখে দিন', 'লিখে দাও',
  ].map(normalize),
)
// Any one of these anywhere makes the reply a no, whatever else was said.
const NO = words(
  'no noo nope nah nay not never dont don cant stop cancel wait wrong reject deny negative',
  'nahi nahin nahee nai naa na mat ruko rukiye rukho galat',
  'नहीं नही नहि ना न नो मत रुको रुकिए रुकिये रुकें रोको रोकिए रहने छोड़ो छोड़िए बंद गलत कैंसल',
  'না নাহ নাহি নো নয় নাই নেই থাক থামুন থামো থামান দাঁড়ান দাঁড়াও বাতিল বন্ধ ভুল',
)

export type Reply = 'yes' | 'no' | 'unclear'

/** Callers must treat 'unclear' (including silence) exactly like 'no'. */
export function parseReply(text: string): Reply {
  const said = normalize(text)
  if (said.split(' ').some((word) => NO.has(word))) return 'no'
  const all = said.split(' ')
  const clear = all.some((word) => YES.has(word)) && all.every((word) => YES.has(word) || FILLER.has(word))
  return clear || PHRASES.has(said) ? 'yes' : 'unclear'
}
