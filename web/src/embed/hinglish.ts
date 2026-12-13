// Hindi as people speak it, with the English words they actually use. Applied to what Sathi says, so the built-in lines and the bank's own
// labels are both covered without a second copy of either. (Other languages get this from Sarvam's everyday-speech translation.)
const WORDS: [string, string][] = [
  ['पता पंक्ति', 'address line'], ['जमा करना', 'submit करना'], ['जमा करें', 'submit करें'], ['लेन-देन', 'transaction'],
  ['राशि', 'amount'], ['अवधि', 'tenure'], ['भुगतान', 'payment'], ['खाता', 'account'], ['खाते', 'account'], ['शेष', 'balance'],
  ['जाँच लीजिए', 'check कर लीजिए'], ['जाँच', 'check'], ['रद्द', 'cancel'], ['अनुरोध', 'request'], ['आवेदन', 'application'], ['विवरण', 'details'], ['प्रकार', 'type'],
  ['उद्देश्य', 'purpose'], ['आय', 'income'], ['मासिक', 'monthly'], ['सीमा', 'limit'], ['शुल्क', 'fee'], ['ब्याज', 'interest'],
  ['निवेश', 'investment'], ['प्राप्तकर्ता', 'payee'], ['कृपया', 'please'], ['उपलब्ध', 'available'], ['सफल', 'successful'],
  ['पन्ना', 'page'], ['पन्ने', 'page'], ['सेवा', 'service'], ['सेवाएँ', 'services'], ['नियोक्ता', 'employer'], ['रोज़गार', 'employment'],
  ['डिब्बा', 'box'], ['डिब्बे', 'box'], ['चुनिए', 'select कीजिए'], ['चुनें', 'select करें'], ['भरिए', 'fill कीजिए'], ['दबाइए', 'press कीजिए'],
  ['रोशन', 'highlight'], ['आँकड़े', 'figures'],
]
const LETTER = '[\\p{L}\\p{M}]'
const RULES = WORDS.map(([hindi, english]) => [new RegExp(`(?<!${LETTER})${hindi}(?!${LETTER})`, 'gu'), english] as const)
/** "खाना" is also food: it means a box only in the company of these words. */
const BOX = new RegExp(`(?<!${LETTER})(यह|हर|एक|सब|कौन सा|highlight|उस|किस) खान[ाे](?!${LETTER})`, 'gu')

export const hinglish = (text: string): string => RULES.reduce((out, [hindi, english]) => out.replace(hindi, english), text).replace(BOX, '$1 box')
