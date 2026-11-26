// Yes/no is decided here by keyword, never by a language model.
import { normalize } from './text.ts'

// The whole reply must be one of these. Anything longer or different is not a yes.
const YES = new Set(
  [
    'yes', 'yes please', 'yeah', 'yes do it', 'yes go ahead', 'ok yes', 'yes yes',
    'haan', 'haan ji', 'ji haan', 'haan kar do',
    'हाँ', 'हाँ जी', 'जी हाँ', 'हाँ हाँ', 'हाँ कर दो', 'हाँ कर दीजिए', 'कर दो', 'कर दीजिए',
    'হ্যাঁ', 'হ্যাঁ হ্যাঁ', 'জি হ্যাঁ', 'হ্যাঁ করুন', 'হ্যাঁ করে দিন', 'হ্যাঁ করে দাও', 'করে দিন',
  ].map(normalize),
)

const NO = new Set(
  ['no', 'not', 'nope', 'dont', 'don', 'stop', 'cancel', 'wait', 'never', 'nahi', 'nahin', 'mat', 'ruko',
    'नहीं', 'नही', 'ना', 'मत', 'रुको', 'रुकिए', 'रहने', 'না', 'নয়', 'নেই', 'থামুন', 'থামো', 'বাতিল'].map(normalize),
)

export type Reply = 'yes' | 'no' | 'unclear'

/** Callers must treat 'unclear' (including silence) exactly like 'no'. */
export function parseReply(text: string): Reply {
  const said = normalize(text)
  if (said.split(' ').some((word) => NO.has(word))) return 'no'
  return YES.has(said) ? 'yes' : 'unclear'
}
