// Texts only the keyed mode and form filling need, in both languages. Everything else comes from the bank's pack.
import type { Text } from '../journey.ts'

export const WORDS = {
  waiting: { hi: 'ज़रूर {name}, आराम से। तैयार होकर माइक दबा दीजिए।', en: 'Of course {name}, take your time. Tap the mic when you are ready.' },
  chatsCleared: { en: 'I have deleted our earlier chats on this device.', hi: 'इस device पर हमारी पिछली बातें मैंने delete कर दी हैं।' },
  louder: { hi: 'मैं आपके फ़ोन की आवाज़ नहीं बदल सकती। फ़ोन के साइड वाले बटन से आवाज़ बढ़ा लीजिए, फिर मुझसे कहिए।', en: 'I cannot change your phone volume. Please raise it with the volume buttons on the side, then ask me again.' },
  goingBack: { hi: 'ठीक है, पिछले पेज पर चलते हैं।', en: 'Alright, going back one page.' },
  noBack: { hi: 'पीछे जाने के लिए कोई पिछला पेज नहीं है।', en: 'There is no earlier page to go back to.' },
  thinking: { hi: 'सुन लिया, एक पल…', en: 'Got it. One moment…' },
  voiceDown: { hi: 'आवाज़ अभी नहीं आ पा रही। जवाब ऊपर लिखा है; अगली बार फिर बोलूँगी।', en: 'My voice is not coming through just now. The answer is written above; I will try again with the next one.' },
  busyNow: { hi: 'अभी बहुत लोग साथी का उपयोग कर रहे हैं। एक पल बाद फिर कोशिश कीजिए; जवाब लिखकर दिखाती रहूँगी।', en: 'Many people are using Sathi right now. Try again in a moment; I will keep writing my answers.' },
  basicMatch: { hi: 'अभी आसान मिलान चल रहा है।', en: 'Using simpler matching for now.' },
  sarvamNotice: { hi: 'बेहतर आवाज़ चालू है। इसके लिए आपकी आवाज़ Sarvam नाम की बाहरी सेवा तक जाती है।', en: 'Better voice is on. Your voice is sent to Sarvam, an outside service, to make this work.' },
  aiNotice: { hi: 'आपकी बात समझने के लिए आपके शब्द OpenRouter की भाषा-मॉडल सेवा को भेजे जाते हैं।', en: 'To understand you, your words are sent to OpenRouter, an AI language service.' },
  about: {
    hi: 'मैं पेज खोल सकती हूँ ({pages}), आपके आँकड़े पढ़कर सुना सकती हूँ ({figures}), फ़ॉर्म भरने में साथ दे सकती हूँ और बटन दिखा सकती हूँ। बटन आप खुद दबाइएगा। आप सीधे अपनी बात कह सकते हैं।',
    en: 'I can open pages ({pages}), read out your figures ({figures}), help you fill forms and point to buttons. You press the buttons yourself. Just talk to me normally, a full sentence is fine.',
  },
  // For a bank whose pack names no forms, so Sathi never offers what it cannot do there.
  aboutNoForms: {
    hi: 'मैं पेज खोल सकती हूँ ({pages}), आपके आँकड़े पढ़कर सुना सकती हूँ ({figures}) और बटन दिखा सकती हूँ। बटन आप खुद दबाइएगा। आप सीधे अपनी बात कह सकते हैं।',
    en: 'I can open pages ({pages}), read out your figures ({figures}) and point to buttons. You press the buttons yourself. Just talk to me normally, a full sentence is fine.',
  },
  // {here} is the page the customer is on, {pages} the bank's own pages.
  around: {
    hi: 'आप अभी {here} पर हैं। मैं आपको यहाँ ले जा सकती हूँ: {pages}। पूरा बैंक घूमकर देखना हो तो कहिए "मुझे घुमाओ"।',
    en: 'You are on {here} right now. I can take you to: {pages}. To be shown around the whole bank, say "show me around".',
  },
  aroundNoHere: {
    hi: 'यहाँ ये पेज हैं: {pages}। पूरा बैंक घूमकर देखना हो तो कहिए "मुझे घुमाओ"।',
    en: 'This bank has these pages: {pages}. To be shown around, say "show me around".',
  },
  notTranslated: { hi: 'अभी इसका अनुवाद नहीं हो पाया, इसलिए जवाब अंग्रेज़ी में है।', en: "I couldn't translate that just now, so here it is in English." },
  miss: { hi: 'माफ़ कीजिए {name}, मैं ठीक से समझ नहीं पाई। अपने शब्दों में एक बार फिर बताइए, या नीचे से चुनिए।', en: 'Sorry {name}, I did not quite get that. Tell me once more in your own words, or pick one of these.' },
  dontKnow: { hi: 'यह जानकारी मेरे पास नहीं है। Helpline आपकी मदद कर सकती है।', en: 'I do not have that information. The helpline can help you.' },
  typeIt: { hi: 'आप चाहें तो नीचे वाले box में type भी कर सकते हैं।', en: 'You can also type it in the box below.' },
  missAgain: { hi: 'कोई बात नहीं {name}, यह मुझसे नहीं हो पा रहा। नीचे से चुनिए, या हेल्पलाइन से बात कीजिए।', en: 'No worries {name}, I still cannot work that one out. Pick one of these, or the helpline can help you.' },
  tourNext: { hi: 'आगे', en: 'Next' },
  noForm: { hi: 'यह फ़ॉर्म मैं नहीं भर सकती। इसे आप खुद भरिए; किसी बटन के लिए पूछिए तो दिखा दूँगी।', en: 'I cannot fill this one for you. Please fill it in yourself; ask me for any button and I will point to it.' },
  tourBack: { hi: 'पीछे', en: 'Back' },
  closing: { hi: 'ठीक है। कुछ चाहिए तो माइक दबाइए।', en: 'Alright. Tap the mic if you need anything.' },
  tourStep: { hi: '{total} में से {n}', en: 'Step {n} of {total}' },
  tourLeft: { hi: 'हमारा टूर बीच में रुक गया था। वहीं से आगे बढ़ें, या शुरू से?', en: 'We were part way through the tour. Shall we resume, or start over?' },
  tourResume: { hi: 'आगे बढ़ें', en: 'Resume' },
  tourAgain: { hi: 'शुरू से', en: 'Start over' },
  tourSkip: { hi: 'टूर छोड़ें', en: 'Skip tour' },
  tourDone: { hi: 'बस इतना ही, {name}! साथी को अपने हिसाब से बदलने के लिए सेटिंग्स में "साथी सेटिंग्स" खोलिए। अब बताइए, क्या करें?', en: 'That is everything, {name}! To change how I work, open Settings and look for "Sathi settings". Now, what would you like to do?' },
  welcomeBack: { hi: 'वापसी पर स्वागत है, {name}!', en: 'Welcome back, {name}!' },
  voiceStranger: { hi: 'माफ़ कीजिए, मैं यह आवाज़ नहीं पहचान पा रहा। आपकी सुरक्षा के लिए बैंक की स्क्रीन पर अपने MPIN या पासवर्ड से फिर साइन इन कीजिए। मुझे वह मत बताइए।', en: 'Sorry, I do not recognise this voice. For your safety, please sign in again with your MPIN or password on the bank screen. Do not tell it to me.' },
  voiceTitle: { hi: 'आवाज़ से पहचान', en: 'Voice recognition' },
  voiceWhy: { hi: 'पाँच वाक्य बोलिए, ताकि साथी आपकी आवाज़ पहचान सके। आपकी रिकॉर्डिंग रखी नहीं जाती; सिर्फ़ आवाज़ के कुछ आँकड़े इसी फ़ोन या कंप्यूटर में रहते हैं, जिन्हें आप कभी भी मिटा सकते हैं। यह लॉगिन की जगह नहीं लेता। कोई और आवाज़ लगी तो बैंक आपका MPIN या पासवर्ड माँगेगा।', en: 'Say five sentences so Sathi can know your voice. Your recordings are not kept; only some numbers about your voice stay on this device, and you can delete them at any time. This does not replace signing in. If the voice sounds different, the bank will ask for your MPIN or password.' },
  voiceStart: { hi: 'मैं सहमत हूँ, आवाज़ दर्ज करें', en: 'I agree, record my voice' },
  voiceDelete: { hi: 'मिटाएँ', en: 'Delete' },
  voiceName: { hi: 'आवाज़ {n}', en: 'Voice {n}' },
  voiceLang: { hi: 'वाक्यों की भाषा', en: 'Language of the sentences' },
  voiceStep: { hi: 'वाक्य {n} / 5', en: 'Sentence {n} of 5' },
  voiceListen: { hi: 'सुनें', en: 'Listen' },
  voiceRecord: { hi: 'माइक दबाकर वाक्य बोलिए', en: 'Tap the mic, then say the sentence' },
  voiceNameAsk: { hi: 'जो व्यक्ति अभी बोलेगा, उसका नाम लिखिए। साथी उन्हें इसी नाम से बुलाएगा।', en: 'Type the name of the person who is about to record. Sathi will call them by it.' },
  voiceNameLabel: { hi: 'बोलने वाले का नाम', en: 'Name of the speaker' },
  voiceNamePlaceholder: { hi: 'रिकॉर्ड करने वाले का नाम', en: 'Name of the person recording' },
  helloVoice: { hi: 'नमस्ते {name}!', en: 'Hello {name}!' },
  micOff: { hi: 'माइक बंद है। बोलने के लिए दबाइए।', en: 'Microphone off. Tap to speak.' },
  micListening: { hi: 'माइक चालू है, बोलिए। बंद करने के लिए दबाइए।', en: 'Listening, speak now. Tap to turn the microphone off.' },
  tapToStop: { hi: 'रोकने के लिए माइक दबाइए।', en: 'Tap the mic to interrupt.' },
  micSpeaking: { hi: 'साथी बोल रहा है। बीच में बोलने के लिए दबाइए।', en: 'Sathi is speaking. Tap to interrupt and speak.' },
  hearFail: { hi: 'माफ़ कीजिए, अभी सुन नहीं पाई। एक बार फिर बोलिए।', en: 'Sorry, I could not hear that just now. Please say it again.' },
  tapToHear: { hi: 'मेरी आवाज़ सुनने के लिए एक बार दबाइए।', en: 'Tap once so I can speak aloud.' },
  tapToHearButton: { hi: 'आवाज़ सुनें', en: 'Play the reply' },
  voiceNameNeeded: { hi: 'कृपया एक नाम लिखिए।', en: 'Please type a name.' },
  voiceContinue: { hi: 'आगे बढ़ें', en: 'Continue' },
  voiceSave: { hi: 'नाम सहेजें', en: 'Save name' },
  carryOn: { hi: 'हम वहीं से आगे बढ़ते हैं।', en: 'Let us carry on where we were.' },
  voiceTest: { hi: 'मेरी आवाज़ जाँचें', en: 'Test my voice' },
  voiceTestSay: { hi: 'दो-तीन सेकंड कुछ भी बोलिए, जैसे "आज मुझे अपना बैलेंस देखना है"।', en: 'Say anything for two or three seconds, like "today I want to check my balance".' },
  voiceIs: { hi: 'यह {name} की आवाज़ लगती है (मिलान 100 में से {score})।', en: 'This sounds like {name} (match {score} of 100).' },
  voiceNotSure: { hi: 'पक्का नहीं कह सकती। सबसे क़रीब {name} है (मिलान 100 में से {score})।', en: 'I cannot be sure. The closest is {name} (match {score} of 100).' },
  voiceRenamed: { hi: 'नाम बदल गया।', en: 'Name saved.' },
  voiceShort: { hi: 'वाक्य बहुत छोटा रह गया। पूरा वाक्य थोड़ा धीरे और साफ़ बोलिए।', en: 'That was too short. Please read the whole sentence, a little slower and clearer.' },
  voiceOdd: { hi: 'यह आवाज़ बाकी से काफ़ी अलग लगी। शांत जगह पर, अपनी आम आवाज़ में, इसी वाक्य को फिर बोलिए।', en: 'That sounded quite different from the others. Please say this sentence again in your normal voice, in a quiet place.' },
  voiceMore: { hi: 'पहचान के लिए थोड़ी और आवाज़ चाहिए। इस वाक्य को थोड़ा धीरे और पूरा बोलिए।', en: 'I need a little more speech to learn your voice. Please read this sentence once more, slowly and in full.' },
  voiceRecording: { hi: 'बोलिए…', en: 'Speak now…' },
  voiceAgain: { hi: 'सुनाई नहीं दिया। एक बार फिर बोलिए।', en: 'I did not catch that. Please say it once more.' },
  voiceWorking: { hi: 'ज़रा रुकिए…', en: 'One moment…' },
  voiceDone: { hi: 'हो गया! अब मैं आपकी आवाज़ पहचानूँगी।', en: 'Done! I will know your voice now.' },
  voiceFail: { hi: 'यहाँ यह अभी नहीं हो पाया।', en: 'That did not work here just now.' },
  tourStart: { hi: 'टूर शुरू करें', en: 'Start the tour' },
  tourOffer: { hi: 'नमस्ते {name}! मैं साथी हूँ। टूर शुरू करें दबाइए, मैं बोलकर सब दिखाती हूँ।', en: 'Hello {name}! I am Sathi. Press Start the tour and I will show you around, out loud.' },
  tourVoice: { hi: 'ऊपर का यह बटन आपकी आवाज़ पहचानना सिखाता है, ताकि मैं आपको पहचान सकूँ।', en: 'This button at the top lets you teach me your voice, so that I can recognise you.' },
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

/** Words that ask to be shown around: the walkthrough starts. They are checked before page names, so "show me around all services" is a tour, not the page. */
export const TOUR_CUES = {
  hi: ['टूर', 'वॉकथ्रू', 'घुमाओ', 'घुमाइए', 'घुमा दो', 'सब दिखाओ', 'सब दिखाइए', 'सब कुछ दिखाओ', 'सब कुछ दिखाइए', 'पूरा बैंक दिखाओ', 'पूरा बैंक दिखाइए', 'सारी सेवाएँ दिखाओ', 'सारी सेवाएं दिखाओ'],
  en: ['show me around', 'show me the bank', 'show me everything', 'take me around', 'take a tour', 'take the tour', 'give me a tour', 'walk me through', 'walkthrough', 'walk through', 'tour', 'ghuma do', 'ghumao'],
}
/** Words that ask what is on this page or in this bank: Sathi lists the pages. */
export const AROUND_CUES = {
  hi: ['इस पेज पर क्या', 'यहाँ क्या क्या', 'यहां क्या क्या', 'यहाँ क्या कर सकता', 'यहां क्या कर सकता', 'कौन सी सेवाएँ', 'कौन सी सेवाएं', 'कौन कौन सी सेवाएँ', 'कौन कौन सी सेवाएं', 'कौन सी सर्विस', 'क्या क्या सेवाएँ', 'क्या सेवाएँ', 'बैंक के बारे में', 'इस पेज के बारे में', 'पेज समझाओ', 'पेज समझाइए', 'यह पेज क्या है'],
  en: ['what is on this page', 'what is on this screen', 'what is on the page', 'what is here', 'what s here', 'what can i do here', 'what do you have', 'what services', 'which services', 'what all services', 'what sections', 'explain this page', 'explain this screen', 'explain the page', 'tell me about the bank', 'tell me about this bank', 'about this bank', 'about this page', 'what is this page', 'what does this bank', 'what does the bank', 'what do you offer', 'what does this page'],
}

/** Spoken while Sathi fills a form for the customer. {label} and {value} are filled in. */
export const FORM = {
  start: { hi: 'ठीक है, मैं एक-एक करके पूछती हूँ और भरती जाती हूँ। जो भी भरूँगी, आपको स्क्रीन पर दिखेगा।', en: "Sure. I'll ask one thing at a time and fill it in. You'll see each answer on the screen." },
  ask: { hi: '{label} बताइए।', en: 'Please tell me the {label}.' },
  askAgain: { hi: 'माफ़ कीजिए, ठीक से सुनाई नहीं दिया। {label} एक बार फिर बताइए।', en: "Sorry, I didn't catch that. Could you say the {label} again?" },
  askChoice: { hi: '{label} बताइए। इनमें से कोई एक: {options}।', en: 'Please choose the {label}: {options}.' },
  already: { hi: '{label} पहले से {value} है। बदलना हो तो आख़िर में उसका नाम बोलिए।', en: 'The {label} is already {value}. Say its name at the end if you want it changed.' },
  skipWords: { hi: ['छोड़ो', 'छोड़ दो', 'स्किप'], en: ['skip', 'skip it', 'leave it empty'] },
  needed: { hi: 'यह खाना ज़रूरी है, इसे छोड़ नहीं सकते।', en: 'This one is needed, so it cannot be skipped.' },
  skipped: { hi: 'ठीक है, इसे छोड़ देते हैं।', en: 'No problem, skipping it.' },
  refused: { hi: '{label} मैं नहीं भर सकती। यह आप खुद लिख दीजिए।', en: "I can't fill in {label}. Please type that one yourself." },
  missing: { hi: 'यह फ़ॉर्म मुझे इस पेज पर नहीं दिख रहा।', en: "I can't find that form on this page." },
  review: { hi: 'अब मैं सब कुछ एक बार पढ़कर सुनाती हूँ। आप हर खाने को देखते जाइए।', en: "Now I'll read it all back. Check each box as I go." },
  item: { hi: '{label}: {value}।', en: '{label}: {value}.' },
  confirm: { hi: 'सब सही है न? "हाँ" कहेंगे तो यही रहेगा। कुछ बदलना हो तो "नहीं" कहिए, या "रद्द" कहिए।', en: 'Is everything right? Say yes to keep it, or no if you want to change something. You can also say cancel.' },
  whichChange: { hi: 'क्या बदलना है? उसका नाम बोलिए। या "रद्द" कहिए, तो सब पहले जैसा हो जाएगा।', en: "What would you like to change? Say its name, or say cancel and I'll put everything back." },
  finished: { hi: 'ठीक है, सब भर गया। जब आप तैयार हों, दिखाए गए बटन को खुद दबा दीजिए। उसे मैं कभी नहीं दबाता।', en: "All set. Everything stays filled in. When you're ready, press the lit button yourself. I never press it." },
  cancelled: { hi: 'रद्द कर दिया। सब खाने पहले जैसे हैं।', en: 'Cancelled. The boxes are back to how they were.' },
  gaveUp: { hi: 'माफ़ कीजिए, मैं समझ नहीं पाई। इसे रोशन खाने में खुद लिख दीजिए, मैं आगे बढ़ जाऊँगी। "पीछे जाओ" या "रद्द" भी कह सकते हैं।', en: "Sorry, I couldn't get that. Please type it in the lit box and I will carry on. You can also say go back, or cancel." },
  notSure: { hi: 'मुझे समझ नहीं आया कौन सा खाना। उसका नाम बोलिए, या "रद्द" कहिए।', en: "I'm not sure which one you mean. Say its name, or say cancel." },
} satisfies Record<string, Text | { hi: string[]; en: string[] }>

/** Offering help with a form, guiding the customer through it, and moving with them from step to step. */
export const GUIDE = {
  offer: { hi: 'क्या मैं रास्ता दिखाऊँ, या आपके लिए भर दूँ?', en: 'Shall I guide you, or fill it for you?' },
  offerApply: { hi: 'आवेदन करना हो तो क्या मैं रास्ता दिखाऊँ, या आपके लिए भर दूँ?', en: 'If you want to apply, shall I guide you, or fill it for you?' },
  guideButton: { hi: 'रास्ता दिखाओ', en: 'Guide me' },
  fillButton: { hi: 'मेरे लिए भरो', en: 'Fill it for me' },
  no: { hi: 'ठीक है। जब चाहें, बता दीजिए।', en: 'Alright. Just tell me whenever you want.' },
  start: { hi: 'ठीक है, आप भरिए और मैं साथ-साथ बताती जाऊँगी।', en: 'Sure. You fill it in and I will show you one box at a time.' },
  field: { hi: 'अब {label}। इसे स्क्रीन पर खुद भरिए।', en: 'Next, {label}. Please fill it in on the screen.' },
  choice: { hi: 'अब {label}। स्क्रीन पर इनमें से चुनिए: {options}।', en: 'Next, {label}. Choose it on the screen: {options}.' },
  hint: { hi: 'इसे स्क्रीन पर भरिए, या कहिए "मेरे लिए भर दो"।', en: 'Please enter it on the screen, or say "fill it for me".' },
  done: { hi: 'सब खाने हो गए। एक बार देख लीजिए, फिर दिखाया गया बटन खुद दबाइए।', en: 'That is every box. Check them, then press the lit button yourself.' },
  yours: { hi: 'एक खाना अभी खाली है, उसे आप खुद भरिए। मैंने उसे रोशन कर दिया है।', en: 'One box is still empty, and that one is yours to fill. I have lit it for you.' },
  inBox: { hi: 'एक डिब्बा खुला है। पहले इसमें चुनिए या लिखिए।', en: 'A box has opened. Choose or fill this first.' },
  did: { hi: 'हो गया। {what}।', en: 'Done. {what}.' },
  waiting: { hi: 'आपका अनुरोध भेज दिया गया है। {what}।', en: 'Sent for processing. {what}.' },
  failed: { hi: 'यह पूरा नहीं हुआ। {what}। स्क्रीन देख लीजिए।', en: 'That did not go through. {what}. Please check the screen.' },
  after: { hi: 'ठीक है। स्क्रीन देख लीजिए और बताइए आगे क्या करना है।', en: 'Okay. Have a look at the screen and tell me what you want next.' },
  lastStep: { hi: 'अब इस पन्ने पर सब कुछ जाँच लीजिए। निशान लगाना और जमा करना आप खुद करेंगे।', en: 'Now check everything on this page. You tick the boxes and submit it yourself.' },
} satisfies Record<string, Text>

/** What Sathi says each time it is opened after the walkthrough: one of these, never the same twice in a row. */
export const GREETINGS: Text[] = [
  { hi: 'नमस्ते {name}! तो आज क्या करना है?', en: 'Hi {name}! So, what are we doing today?' },
  { hi: 'हेलो {name}! बताइए, किस काम में साथ दूँ?', en: 'Hello {name}! What shall I help you with?' },
  { hi: '{name}, आपको फिर देखकर अच्छा लगा! कहाँ से शुरू करें?', en: 'Good to see you again, {name}! Where shall we start?' },
  { hi: 'जी {name}, मैं सुन रही हूँ। क्या चल रहा है आज?', en: 'I am all ears, {name}. What is on your mind today?' },
  { hi: 'नमस्ते {name}! बैलेंस देखें, बिल भरें, या कुछ और?', en: 'Hey {name}! Check your balance, pay a bill, or something else?' },
  { hi: '{time} {name}! आज के लिए क्या सोचा है?', en: '{time}, {name}! What is the plan for today?' },
]
const TIMES: Text[] = [{ hi: 'सुप्रभात', en: 'Good morning' }, { hi: 'नमस्ते', en: 'Good afternoon' }, { hi: 'शुभ संध्या', en: 'Good evening' }]
/** The line for pick (any whole number from 0), with the time of day by the customer's own clock. */
export const greeting = (pick: number, hour: number, lang: 'hi' | 'en') =>
  GREETINGS[pick % GREETINGS.length][lang].replace('{time}', TIMES[hour < 12 ? 0 : hour < 17 ? 1 : 2][lang])

/** Everyday talk, answered warmly and always leading back to the bank. Fixed lines only: nothing here states a figure, a term or advice. */
export const CHAT: Record<'hello' | 'how' | 'thanks' | 'worried' | 'ok' | 'bye', Text> = {
  hello: { hi: 'नमस्ते {name}! आपसे बात करके अच्छा लगा। बताइए, क्या देखना है?', en: 'Hello {name}! Lovely to hear from you. What shall we look at?' },
  how: { hi: 'मैं बढ़िया हूँ {name}, पूछने के लिए शुक्रिया! आप बताइए, आज किस काम में साथ दूँ?', en: 'I am doing well, {name}, thank you for asking! What can I help you with today?' },
  thanks: { hi: 'आपका स्वागत है {name}! और कुछ चाहिए तो बस कह दीजिए।', en: 'You are most welcome, {name}! Just say if you need anything else.' },
  worried: { hi: 'घबराइए मत {name}, मैं आपके साथ हूँ। हम एक-एक कदम करके करेंगे, और बटन तभी दबेगा जब आप खुद दबाएँगे। बताइए, कहाँ अटके हैं?', en: 'Please do not worry, {name}, I am with you. We will go one step at a time, and nothing gets pressed unless you press it. Where are you stuck?' },
  ok: { hi: 'ठीक है {name}। जब आप तैयार हों, बस बता दीजिए।', en: 'Alright {name}. Tell me whenever you are ready.' },
  bye: { hi: 'ठीक है {name}, अपना ध्यान रखिए! जब भी ज़रूरत हो, मैं यहीं हूँ।', en: 'Alright {name}, take care! I am right here whenever you need me.' },
}

/** The walkthrough's steps about Sathi itself: everything it can do. */
export const TOUR: Text[] = [
  { hi: '{name}, आपका स्वागत है! मैं साथी हूँ, इस बैंक में आपका साथी। चलिए एक छोटा टूर करते हैं। आप आगे या टूर छोड़ें भी दबा सकते हैं।', en: 'Welcome, {name}! I am Sathi, your companion at this bank. Let me show you around. You can press Next, or skip the tour.' },
  { hi: 'मुझसे बात करने के लिए माइक दबाइए, या नीचे लिखिए। हिंदी, अंग्रेज़ी या अपनी भारतीय भाषा में, जैसे घर पर बोलते हैं वैसे ही।', en: 'Tap the mic and talk to me, or type below. Hindi, English or your own Indian language, just the way you speak at home.' },
  { hi: 'माइक का रंग देखिए। हरा हो तो बोलिए। लाल हो तो रुकिए: मैं बोल रही हूँ या माइक बंद है। बीच में बोलने के लिए उसे दबाइए।', en: 'Watch the colour of the mic. Green means speak. Red means wait: I am talking, or the mic is off. Tap it to cut in.' },
  { hi: 'कहिए "कार्ड खोलो" तो पेज खोल दूँगी। पूछिए "मेरा बैलेंस क्या है" तो पढ़कर सुना दूँगी।', en: 'Say "open cards" and I will take you there. Ask "what is my balance" and I will read it out.' },
  { hi: 'आप यह भी कह सकते हैं: फिर से बोलो, धीरे बोलो, रुको, पीछे जाओ, या अंग्रेज़ी में बोलो।', en: 'You can also say: repeat, speak slowly, stop, go back, or Hindi mein bolo.' },
  { hi: 'फ़ॉर्म वाला पेज खुलते ही मैं पूछूँगी: रास्ता दिखाऊँ या मैं भर दूँ? आख़िर में सब पढ़कर सुनाऊँगी, और "रद्द करो" कहने पर सब पहले जैसा हो जाएगा।', en: 'On a page with a form I ask: shall I guide you, or fill it for you? I read everything back at the end, and "cancel" puts the boxes back.' },
  { hi: 'मैं बटन चमकाकर दिखाती हूँ, दबाते हमेशा आप हैं, और दबाते ही मैं आगे बढ़ती हूँ। पासवर्ड, OTP या PIN मुझे कभी मत बताइए।', en: 'I light up the button you need, you press it, and I carry on from there. Never tell me your password, OTP or PIN.' },
  { hi: 'मैं बोल रही हूँ तब भी आप बीच में बोल सकते हैं। ऊपर के बटन मुझे छोटा करते हैं या बड़ा पैनल खोलते हैं।', en: 'You can talk over me at any time. The buttons at the top shrink me or open a big chat panel.' },
  { hi: 'साइन आउट करने तक मुझे हमारी बातचीत याद रहती है। पूरी बातचीत बड़े पैनल में पढ़िए।', en: 'I remember our chat until you sign out. Open the big panel to read it all.' },
]

/** What each part of a bank is for, found by the words in its menu heading. Anything else is simply named. */
export const SECTIONS: [RegExp, Text][] = [
  [/home|होम/i, { hi: '{title}: आपके खाते की एक झलक।', en: '{title}: your account at a glance.' }],
  [/transaction|statement|history|लेन-?देन/i, { hi: '{title}: आपके पैसे कहाँ आए और कहाँ गए।', en: '{title}: where your money came from and went.' }],
  [/pay|transfer|upi|bill|send|भुगतान|भेज|बिल/i, { hi: '{title}: पैसे भेजने और बिल भरने के लिए।', en: '{title}: to send money and pay bills.' }],
  [/card|कार्ड/i, { hi: '{title}: आपके कार्ड और उनके नियंत्रण।', en: '{title}: your cards and their controls.' }],
  [/loan|लोन|ऋण/i, { hi: '{title}: लोन देखने और आवेदन करने के लिए।', en: '{title}: to see loans and apply.' }],
  [/invest|deposit|fund|saving|निवेश|जमा/i, { hi: '{title}: जमा और निवेश के लिए।', en: '{title}: for deposits and investments.' }],
  [/insight|analy|spend|खर्च/i, { hi: '{title}: आपके खर्च का हिसाब।', en: '{title}: how you are spending.' }],
  [/reward|offer|point|इनाम|ऑफ़र/i, { hi: '{title}: आपके पॉइंट और ऑफ़र।', en: '{title}: your points and offers.' }],
  [/support|help|contact|मदद|सहायता/i, { hi: '{title}: मदद या शिकायत के लिए।', en: '{title}: for help or a complaint.' }],
  [/setting|profile|सेटिंग|प्रोफ़ाइल/i, { hi: '{title}: अपनी पसंद बदलने के लिए, साथी की सेटिंग भी।', en: '{title}: to change your preferences, including mine.' }],
  [/service|more|all|सेवा|और/i, { hi: '{title}: बैंक की बाकी सारी सेवाएँ।', en: '{title}: every other service of the bank.' }],
]
export const sectionLine = (title: string, lang: 'hi' | 'en') =>
  (SECTIONS.find(([words]) => words.test(title))?.[1] ?? { hi: 'यह है {title}।', en: 'This is {title}.' })[lang].replace('{title}', title)
