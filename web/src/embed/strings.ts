// Texts only the keyed mode and form filling need, in both languages. Everything else comes from the bank's pack.
import type { Text } from '../journey.ts'

export const WORDS = {
  basicVoice: { hi: 'अभी साधारण आवाज़ चल रही है।', en: 'Using the basic voice for now.' },
  basicMatch: { hi: 'अभी आसान मिलान चल रहा है।', en: 'Using simpler matching for now.' },
  sarvamNotice: { hi: 'बेहतर आवाज़ चालू है। इसके लिए आपकी आवाज़ Sarvam नाम की बाहरी सेवा तक जाती है।', en: 'Better voice is on. Your voice is sent to Sarvam, an outside service, to make this work.' },
  aiNotice: { hi: 'आपकी बात समझने के लिए आपके शब्द OpenRouter की भाषा-मॉडल सेवा को भेजे जाते हैं।', en: 'To understand you, your words are sent to OpenRouter, an AI language service.' },
  about: {
    hi: 'मैं पेज खोल सकता हूँ ({pages}), आपके आँकड़े पढ़कर सुना सकता हूँ ({figures}), फ़ॉर्म भरने में साथ दे सकता हूँ और बटन दिखा सकता हूँ। बटन आप खुद दबाइएगा। आप सीधे अपनी बात कह सकते हैं।',
    en: 'I can open pages ({pages}), read out your figures ({figures}), help you fill forms and point to buttons. You press the buttons yourself. Just talk to me normally, a full sentence is fine.',
  },
  // For a bank whose pack names no forms, so Sathi never offers what it cannot do there.
  aboutNoForms: {
    hi: 'मैं पेज खोल सकता हूँ ({pages}), आपके आँकड़े पढ़कर सुना सकता हूँ ({figures}) और बटन दिखा सकता हूँ। बटन आप खुद दबाइएगा। आप सीधे अपनी बात कह सकते हैं।',
    en: 'I can open pages ({pages}), read out your figures ({figures}) and point to buttons. You press the buttons yourself. Just talk to me normally, a full sentence is fine.',
  },
  notTranslated: { hi: 'अभी इसका अनुवाद नहीं हो पाया, इसलिए जवाब अंग्रेज़ी में है।', en: "I couldn't translate that just now, so here it is in English." },
  hello: { hi: 'नमस्ते {name}! मैं साथी हूँ।', en: 'Hello {name}! I am Sathi.' },
  tourNext: { hi: 'आगे', en: 'Next' },
  tourSkip: { hi: 'टूर छोड़ें', en: 'Skip tour' },
  tourDone: { hi: 'टूर पूरा हुआ, {name}। साथी को अपने हिसाब से बदलने के लिए सेटिंग्स में "साथी सेटिंग्स" खोलिए। अब बताइए, क्या करें?', en: 'That is the tour, {name}. To change how I work, open Settings and look for "Sathi settings". Now, what would you like to do?' },
  close: { hi: 'बंद करें', en: 'Close' },
  minimise: { hi: 'छोटा करें', en: 'Minimise' },
  maximise: { hi: 'बड़ा करें, साइड पैनल में खोलें', en: 'Expand to a side panel' },
  restore: { hi: 'वापस छोटा करें', en: 'Restore' },
  noSecrets: { hi: 'कृपया अपना OTP या निजी जानकारी बोलकर न बताएँ।', en: "Please don't say your OTP or share private information aloud." },
} satisfies Record<string, Text>

/** Words that ask what Sathi can do. */
export const ABOUT_CUES = {
  hi: ['आप क्या कर सकते', 'क्या मदद कर', 'कैसे मदद', 'आप कौन', 'आप क्या क्या'],
  en: ['what can you', 'what do you do', 'how can you help', 'who are you', 'what are you', 'what exactly can you', 'help me with'],
}

/** Spoken while Sathi fills a form for the customer. {label} and {value} are filled in. */
export const FORM = {
  start: { hi: 'ठीक है, मैं एक-एक करके पूछता हूँ और भरता जाता हूँ। जो भी भरूँगा, आपको स्क्रीन पर दिखेगा।', en: "Sure. I'll ask one thing at a time and fill it in. You'll see each answer on the screen." },
  ask: { hi: '{label} बताइए।', en: "What's the {label}?" },
  askAgain: { hi: 'माफ़ कीजिए, ठीक से सुनाई नहीं दिया। {label} एक बार फिर बताइए।', en: "Sorry, I didn't catch that. Could you say the {label} again?" },
  askChoice: { hi: '{label} बताइए। इनमें से कोई एक: {options}।', en: "What's the {label}? You can pick one of these: {options}." },
  skipWords: { hi: ['छोड़ो', 'छोड़ दो', 'स्किप'], en: ['skip', 'skip it', 'leave it empty'] },
  skipped: { hi: 'ठीक है, इसे छोड़ देते हैं।', en: 'No problem, skipping it.' },
  refused: { hi: '{label} मैं नहीं भर सकता। यह आप खुद लिख दीजिए।', en: "I can't fill in {label}. Please type that one yourself." },
  missing: { hi: 'यह फ़ॉर्म मुझे इस पेज पर नहीं दिख रहा।', en: "I can't find that form on this page." },
  review: { hi: 'अब मैं सब कुछ एक बार पढ़कर सुनाता हूँ। आप हर खाने को देखते जाइए।', en: "Now I'll read it all back. Check each box as I go." },
  item: { hi: '{label}: {value}।', en: '{label}: {value}.' },
  confirm: { hi: 'सब सही है न? "हाँ" कहेंगे तो यही रहेगा। कुछ बदलना हो तो "नहीं" कहिए, या "रद्द" कहिए।', en: 'Is everything right? Say yes to keep it, or no if you want to change something. You can also say cancel.' },
  whichChange: { hi: 'क्या बदलना है? उसका नाम बोलिए। या "रद्द" कहिए, तो सब पहले जैसा हो जाएगा।', en: "What would you like to change? Say its name, or say cancel and I'll put everything back." },
  finished: { hi: 'ठीक है, सब भर गया। जब आप तैयार हों, दिखाए गए बटन को खुद दबा दीजिए। उसे मैं कभी नहीं दबाता।', en: "All set. Everything stays filled in. When you're ready, press the lit button yourself. I never press it." },
  cancelled: { hi: 'रद्द कर दिया। सब खाने पहले जैसे हैं।', en: 'Cancelled. The boxes are back to how they were.' },
  gaveUp: { hi: 'माफ़ कीजिए, मैं समझ नहीं पाया। सब खाने पहले जैसे कर दिए हैं, आप खुद लिख सकते हैं।', en: "Sorry, I couldn't get that. I've put the boxes back, so you can type it yourself." },
  notSure: { hi: 'मुझे समझ नहीं आया कौन सा खाना। उसका नाम बोलिए, या "रद्द" कहिए।', en: "I'm not sure which one you mean. Say its name, or say cancel." },
} satisfies Record<string, Text | { hi: string[]; en: string[] }>

/** The first steps of the walkthrough, about Sathi's own card. The steps about the bank's page come from the bank's own markup. */
export const TOUR: Text[] = [
    { hi: '{name}, आपका स्वागत है! मैं साथी हूँ, आपका बैंकिंग साथी। चलिए एक छोटा टूर करते हैं। यहाँ माइक दबाकर बोलिए, या नीचे लिखिए। मैं कई भारतीय भाषाएँ समझता हूँ।', en: 'Welcome, {name}! I am Sathi, your banking companion. Let us take a quick tour. Tap the mic to talk, or type below. I understand many Indian languages.' },
    { hi: 'आप कह सकते हैं "मेरा बैलेंस क्या है" या "कार्ड खोलो"। मैं पेज खोलता हूँ और बटन दिखाता हूँ, पर बटन हमेशा आप खुद दबाते हैं।', en: 'Try saying "what is my balance" or "open cards". I open pages and point to buttons, but you always press the buttons yourself.' },
    { hi: 'ऊपर का छोटा करें बटन मुझे छोटा कर देता है, और बड़ा करें बटन दाईं तरफ पूरी बातचीत का पैनल खोलता है।', en: 'The minimise button shrinks me, and the expand button opens a big conversation panel on the right.' },
]
