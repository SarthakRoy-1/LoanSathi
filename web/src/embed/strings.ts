// Texts only the keyed mode and form filling need, in both languages. Everything else comes from the bank's pack.
import type { Text } from '../journey.ts'

export const WORDS = {
  basicVoice: { hi: 'सामान्य आवाज़ इस्तेमाल हो रही है।', en: 'Using basic voice.' },
  basicMatch: { hi: 'सामान्य पहचान इस्तेमाल हो रही है।', en: 'Using basic understanding.' },
  sarvamNotice: { hi: 'बेहतर आवाज़ चालू है: आपकी आवाज़ तीसरे पक्ष (Sarvam) की सेवा को भेजी जाती है।', en: 'Better voice is on: your voice is sent to a third party (Sarvam).' },
  aiNotice: { hi: 'आपके शब्द समझने के लिए एक भाषा मॉडल (OpenRouter) को भेजे जाते हैं।', en: 'Your words are sent to a language model (OpenRouter) to understand them.' },
  about: {
    hi: 'मैं इस साइट पर आपकी मदद करता हूँ: पेज खोलना ({pages}), आपके आँकड़े पढ़कर सुनाना ({figures}), फ़ॉर्म भरने में साथ देना और बटन दिखाना। बटन आप खुद दबाते हैं। आप पूरे वाक्य में पूछ सकते हैं।',
    en: 'I help you on this site: opening pages ({pages}), reading out your figures ({figures}), filling forms with you and pointing at buttons. You press the buttons yourself. You can ask in a full sentence.',
  },
  // For a bank whose pack names no forms, so Sathi never offers what it cannot do there.
  aboutNoForms: {
    hi: 'मैं इस साइट पर आपकी मदद करता हूँ: पेज खोलना ({pages}), आपके आँकड़े पढ़कर सुनाना ({figures}) और बटन दिखाना। बटन आप खुद दबाते हैं। आप पूरे वाक्य में पूछ सकते हैं।',
    en: 'I help you on this site: opening pages ({pages}), reading out your figures ({figures}) and pointing at buttons. You press the buttons yourself. You can ask in a full sentence.',
  },
  notTranslated: { hi: 'यह जवाब अनुवाद नहीं हो सका, इसलिए अंग्रेज़ी में है।', en: 'This reply could not be translated just now, so it is in English.' },
  close: { hi: 'बंद करें', en: 'Close' },
  noSecrets: { hi: 'OTP या निजी जानकारी न बोलें।', en: 'Do not say your OTP or private details.' },
} satisfies Record<string, Text>

/** Words that ask what Sathi can do. */
export const ABOUT_CUES = {
  hi: ['आप क्या कर सकते', 'क्या मदद कर', 'कैसे मदद', 'आप कौन', 'आप क्या क्या'],
  en: ['what can you', 'what do you do', 'how can you help', 'who are you', 'what are you', 'what exactly can you', 'help me with'],
}

/** Spoken while Sathi fills a form for the customer. {label} and {value} are filled in. */
export const FORM = {
  start: { hi: 'ठीक है, मैं आपसे पूछकर भरता हूँ। जो भी भरूँगा, वह आपको दिखेगा।', en: 'All right, I will ask you and fill it in. You will see each answer as I fill it.' },
  ask: { hi: '{label} बताइए।', en: 'What is the {label}?' },
  askAgain: { hi: 'माफ़ कीजिए, समझ नहीं आया। {label} फिर से बताइए।', en: 'Sorry, I did not catch that. What is the {label}?' },
  askChoice: { hi: '{label} बताइए: {options}।', en: 'What is the {label}? Choose one: {options}.' },
  skipWords: { hi: ['छोड़ो', 'छोड़ दो', 'स्किप'], en: ['skip', 'skip it', 'leave it empty'] },
  skipped: { hi: 'ठीक है, इसे छोड़ दिया।', en: 'All right, skipped.' },
  refused: { hi: '{label} मैं नहीं भरता, इसे आप खुद लिखिए।', en: 'I do not fill {label}; please type it yourself.' },
  missing: { hi: 'यह फ़ॉर्म इस पेज पर नहीं मिला।', en: 'I cannot find that form on this page.' },
  review: { hi: 'अब मैं सब पढ़कर सुनाता हूँ। हर डिब्बा देखिए।', en: 'Now I will read everything back. Check each box.' },
  item: { hi: '{label}: {value}।', en: '{label}: {value}.' },
  confirm: { hi: 'क्या सब सही है? हाँ कहिए तो भरा रहेगा, नहीं कहिए तो बदलिए या रद्द कीजिए।', en: 'Is everything right? Say yes to keep it, or no to change something or cancel.' },
  whichChange: { hi: 'क्या बदलना है? उसका नाम बोलिए, या रद्द कहिए, सब पहले जैसा हो जाएगा।', en: 'What should I change? Say its name, or say cancel and everything goes back as it was.' },
  finished: { hi: 'ठीक है, सब भरा रहेगा। जब तैयार हों, चमकता बटन आप खुद दबाइए। मैं इसे नहीं दबाता।', en: 'Done. Everything stays filled in. When you are ready, press the lit button yourself. I never press it.' },
  cancelled: { hi: 'रद्द किया। सब डिब्बे पहले जैसे हो गए।', en: 'Cancelled. The boxes are back as they were.' },
  gaveUp: { hi: 'मैं समझ नहीं पाया। सब डिब्बे पहले जैसे हैं, आप खुद लिख सकते हैं।', en: 'I could not catch that. The boxes are back as they were; you can type it yourself.' },
  notSure: { hi: 'समझ नहीं आया कि कौन सा डिब्बा। उसका नाम बोलिए, या रद्द कहिए।', en: 'I am not sure which one. Say its name, or say cancel.' },
} satisfies Record<string, Text | { hi: string[]; en: string[] }>
