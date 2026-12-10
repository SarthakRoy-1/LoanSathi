# Everything Sathi says (2026-12-10)

**A** is built into Sathi and is written here straight from `web/src/embed/strings.ts`. **B** and **C** live in each bank's journey pack (Lumen's shown).
The name Sathi is respelled for the voice in code (`forVoice`).

## A. Built into Sathi

### CHAT

| Key | Hindi | English |
|---|---|---|
| hello | नमस्ते {name}! आपसे बात करके अच्छा लगा। बताइए, क्या देखना है? | Hello {name}! Lovely to hear from you. What shall we look at? |
| how | मैं बढ़िया हूँ {name}, पूछने के लिए शुक्रिया! आप बताइए, आज किस काम में साथ दूँ? | I am doing well, {name}, thank you for asking! What can I help you with today? |
| thanks | आपका स्वागत है {name}! और कुछ चाहिए तो बस कह दीजिए। | You are most welcome, {name}! Just say if you need anything else. |
| worried | घबराइए मत {name}, मैं आपके साथ हूँ। हम एक-एक कदम करके करेंगे, और बटन तभी दबेगा जब आप खुद दबाएँगे। बताइए, कहाँ अटके हैं? | Please do not worry, {name}, I am with you. We will go one step at a time, and nothing gets pressed unless you press it. Where are you stuck? |
| ok | ठीक है {name}। जब आप तैयार हों, बस बता दीजिए। | Alright {name}. Tell me whenever you are ready. |
| bye | ठीक है {name}, अपना ध्यान रखिए! जब भी ज़रूरत हो, मैं यहीं हूँ। | Alright {name}, take care! I am right here whenever you need me. |

### FORM

| Key | Hindi | English |
|---|---|---|
| start | ठीक है, मैं एक-एक करके पूछता हूँ और भरता जाता हूँ। जो भी भरूँगा, आपको स्क्रीन पर दिखेगा। | Sure. I'll ask one thing at a time and fill it in. You'll see each answer on the screen. |
| ask | {label} बताइए। | Please tell me the {label}. |
| askAgain | माफ़ कीजिए, ठीक से सुनाई नहीं दिया। {label} एक बार फिर बताइए। | Sorry, I didn't catch that. Could you say the {label} again? |
| askChoice | {label} बताइए। इनमें से कोई एक: {options}। | Please choose the {label}: {options}. |
| already | {label} पहले से {value} है। बदलना हो तो आख़िर में उसका नाम बोलिए। | The {label} is already {value}. Say its name at the end if you want it changed. |
| skipWords | छोड़ो / छोड़ दो / स्किप | skip / skip it / leave it empty |
| skipped | ठीक है, इसे छोड़ देते हैं। | No problem, skipping it. |
| refused | {label} मैं नहीं भर सकता। यह आप खुद लिख दीजिए। | I can't fill in {label}. Please type that one yourself. |
| missing | यह फ़ॉर्म मुझे इस पेज पर नहीं दिख रहा। | I can't find that form on this page. |
| review | अब मैं सब कुछ एक बार पढ़कर सुनाता हूँ। आप हर खाने को देखते जाइए। | Now I'll read it all back. Check each box as I go. |
| item | {label}: {value}। | {label}: {value}. |
| confirm | सब सही है न? "हाँ" कहेंगे तो यही रहेगा। कुछ बदलना हो तो "नहीं" कहिए, या "रद्द" कहिए। | Is everything right? Say yes to keep it, or no if you want to change something. You can also say cancel. |
| whichChange | क्या बदलना है? उसका नाम बोलिए। या "रद्द" कहिए, तो सब पहले जैसा हो जाएगा। | What would you like to change? Say its name, or say cancel and I'll put everything back. |
| finished | ठीक है, सब भर गया। जब आप तैयार हों, दिखाए गए बटन को खुद दबा दीजिए। उसे मैं कभी नहीं दबाता। | All set. Everything stays filled in. When you're ready, press the lit button yourself. I never press it. |
| cancelled | रद्द कर दिया। सब खाने पहले जैसे हैं। | Cancelled. The boxes are back to how they were. |
| gaveUp | माफ़ कीजिए, मैं समझ नहीं पाया। सब खाने पहले जैसे कर दिए हैं, आप खुद लिख सकते हैं। | Sorry, I couldn't get that. I've put the boxes back, so you can type it yourself. |
| notSure | मुझे समझ नहीं आया कौन सा खाना। उसका नाम बोलिए, या "रद्द" कहिए। | I'm not sure which one you mean. Say its name, or say cancel. |

### GREETINGS

| Key | Hindi | English |
|---|---|---|
| 1 | नमस्ते {name}! तो आज क्या करना है? | Hi {name}! So, what are we doing today? |
| 2 | हेलो {name}! बताइए, किस काम में साथ दूँ? | Hello {name}! What shall I help you with? |
| 3 | {name}, आपको फिर देखकर अच्छा लगा! कहाँ से शुरू करें? | Good to see you again, {name}! Where shall we start? |
| 4 | जी {name}, मैं सुन रहा हूँ। क्या चल रहा है आज? | I am all ears, {name}. What is on your mind today? |
| 5 | नमस्ते {name}! बैलेंस देखें, बिल भरें, या कुछ और? | Hey {name}! Check your balance, pay a bill, or something else? |
| 6 | {time} {name}! आज के लिए क्या सोचा है? | {time}, {name}! What is the plan for today? |

### GUIDE

| Key | Hindi | English |
|---|---|---|
| offer | क्या मैं रास्ता दिखाऊँ, या आपके लिए भर दूँ? | Shall I guide you, or fill it for you? |
| offerApply | आवेदन करना हो तो क्या मैं रास्ता दिखाऊँ, या आपके लिए भर दूँ? | If you want to apply, shall I guide you, or fill it for you? |
| guideButton | रास्ता दिखाओ | Guide me |
| fillButton | मेरे लिए भरो | Fill it for me |
| no | ठीक है। जब चाहें, बता दीजिए। | Alright. Just tell me whenever you want. |
| start | ठीक है, आप भरिए और मैं साथ-साथ बताता जाऊँगा। | Sure. You fill it in and I will show you one box at a time. |
| field | अब {label}। इसे स्क्रीन पर खुद भरिए। | Next, {label}. Please fill it in on the screen. |
| choice | अब {label}। स्क्रीन पर इनमें से चुनिए: {options}। | Next, {label}. Choose it on the screen: {options}. |
| hint | इसे स्क्रीन पर भरिए, या कहिए "मेरे लिए भर दो"। | Please enter it on the screen, or say "fill it for me". |
| done | सब खाने हो गए। एक बार देख लीजिए, फिर दिखाया गया बटन खुद दबाइए। | That is every box. Check them, then press the lit button yourself. |
| yours | एक खाना अभी खाली है, उसे आप खुद भरिए। मैंने उसे रोशन कर दिया है। | One box is still empty, and that one is yours to fill. I have lit it for you. |
| inBox | एक डिब्बा खुला है। पहले इसमें चुनिए या लिखिए। | A box has opened. Choose or fill this first. |
| did | हो गया। {what}। | Done. {what}. |
| waiting | आपका अनुरोध भेज दिया गया है। {what}। | Sent for processing. {what}. |
| failed | यह पूरा नहीं हुआ। {what}। स्क्रीन देख लीजिए। | That did not go through. {what}. Please check the screen. |
| after | ठीक है। स्क्रीन देख लीजिए और बताइए आगे क्या करना है। | Okay. Have a look at the screen and tell me what you want next. |
| lastStep | अब इस पन्ने पर सब कुछ जाँच लीजिए। निशान लगाना और जमा करना आप खुद करेंगे। | Now check everything on this page. You tick the boxes and submit it yourself. |

### SECTIONS

| Key | Hindi | English |
|---|---|---|
| home\|होमi | {title}: आपके खाते की एक झलक। | {title}: your account at a glance. |
| transaction\|statemen | {title}: आपके पैसे कहाँ आए और कहाँ गए। | {title}: where your money came from and went. |
| pay\|transfer\|upi\|bil | {title}: पैसे भेजने और बिल भरने के लिए। | {title}: to send money and pay bills. |
| card\|कार्डi | {title}: आपके कार्ड और उनके नियंत्रण। | {title}: your cards and their controls. |
| loan\|लोन\|ऋणi | {title}: लोन देखने और आवेदन करने के लिए। | {title}: to see loans and apply. |
| invest\|deposit\|fund\| | {title}: जमा और निवेश के लिए। | {title}: for deposits and investments. |
| insight\|analy\|spend\| | {title}: आपके खर्च का हिसाब। | {title}: how you are spending. |
| reward\|offer\|point\|इ | {title}: आपके पॉइंट और ऑफ़र। | {title}: your points and offers. |
| support\|help\|contact | {title}: मदद या शिकायत के लिए। | {title}: for help or a complaint. |
| setting\|profile\|सेटि | {title}: अपनी पसंद बदलने के लिए, साथी की सेटिंग भी। | {title}: to change your preferences, including mine. |
| service\|more\|all\|सेव | {title}: बैंक की बाकी सारी सेवाएँ। | {title}: every other service of the bank. |

### TOUR

| Key | Hindi | English |
|---|---|---|
| 1 | {name}, आपका स्वागत है! मैं साथी हूँ, इस बैंक में आपका साथी। चलिए एक छोटा टूर करते हैं। आप आगे या टूर छोड़ें भी दबा सकते हैं। | Welcome, {name}! I am Sathi, your companion at this bank. Let me show you around. You can press Next, or skip the tour. |
| 2 | मुझसे बात करने के लिए माइक दबाइए, या नीचे लिखिए। हिंदी, अंग्रेज़ी या अपनी भारतीय भाषा में, जैसे घर पर बोलते हैं वैसे ही। | Tap the mic and talk to me, or type below. Hindi, English or your own Indian language, just the way you speak at home. |
| 3 | माइक का रंग देखिए। हरा हो तो बोलिए। नारंगी हो तो मैं बोल रहा हूँ, बीच में रोकने के लिए उसे दबाइए। लाल हो तो माइक बंद है। | Watch the colour of the mic. Green means speak. Orange means I am talking; tap it to cut in. Red means the mic is off. |
| 4 | कहिए "कार्ड खोलो" तो पेज खोल दूँगा। पूछिए "मेरा बैलेंस क्या है" तो पढ़कर सुना दूँगा। | Say "open cards" and I will take you there. Ask "what is my balance" and I will read it out. |
| 5 | आप यह भी कह सकते हैं: फिर से बोलो, धीरे बोलो, रुको, पीछे जाओ, या अंग्रेज़ी में बोलो। | You can also say: repeat, speak slowly, stop, go back, or Hindi mein bolo. |
| 6 | फ़ॉर्म वाला पेज खुलते ही मैं पूछूँगा: रास्ता दिखाऊँ या मैं भर दूँ? आख़िर में सब पढ़कर सुनाऊँगा, और "रद्द करो" कहने पर सब पहले जैसा हो जाएगा। | On a page with a form I ask: shall I guide you, or fill it for you? I read everything back at the end, and "cancel" puts the boxes back. |
| 7 | मैं बटन चमकाकर दिखाता हूँ, दबाते हमेशा आप हैं, और दबाते ही मैं आगे बढ़ता हूँ। पासवर्ड, OTP या PIN मुझे कभी मत बताइए। | I light up the button you need, you press it, and I carry on from there. Never tell me your password, OTP or PIN. |
| 8 | मैं बोल रहा हूँ तब भी आप बीच में बोल सकते हैं। ऊपर के बटन मुझे छोटा करते हैं या बड़ा पैनल खोलते हैं। | You can talk over me at any time. The buttons at the top shrink me or open a big chat panel. |
| 9 | साइन आउट करने तक मुझे हमारी बातचीत याद रहती है। पूरी बातचीत बड़े पैनल में पढ़िए। | I remember our chat until you sign out. Open the big panel to read it all. |

### WORDS

| Key | Hindi | English |
|---|---|---|
| waiting | ज़रूर {name}, आराम से। तैयार होकर माइक दबा दीजिए। | Of course {name}, take your time. Tap the mic when you are ready. |
| louder | मैं आपके फ़ोन की आवाज़ नहीं बदल सकता। फ़ोन के साइड वाले बटन से आवाज़ बढ़ा लीजिए, फिर मुझसे कहिए। | I cannot change your phone volume. Please raise it with the volume buttons on the side, then ask me again. |
| goingBack | ठीक है, पिछले पेज पर चलते हैं। | Alright, going back one page. |
| noBack | पीछे जाने के लिए कोई पिछला पेज नहीं है। | There is no earlier page to go back to. |
| voiceDown | आवाज़ अभी नहीं आ पा रही। जवाब ऊपर लिखा है; अगली बार फिर बोलूँगा। | My voice is not coming through just now. The answer is written above; I will try again with the next one. |
| busyNow | अभी बहुत लोग साथी का उपयोग कर रहे हैं। एक पल बाद फिर कोशिश कीजिए; जवाब लिखकर दिखाता रहूँगा। | Many people are using Sathi right now. Try again in a moment; I will keep writing my answers. |
| basicMatch | अभी आसान मिलान चल रहा है। | Using simpler matching for now. |
| sarvamNotice | बेहतर आवाज़ चालू है। इसके लिए आपकी आवाज़ Sarvam नाम की बाहरी सेवा तक जाती है। | Better voice is on. Your voice is sent to Sarvam, an outside service, to make this work. |
| aiNotice | आपकी बात समझने के लिए आपके शब्द OpenRouter की भाषा-मॉडल सेवा को भेजे जाते हैं। | To understand you, your words are sent to OpenRouter, an AI language service. |
| about | मैं पेज खोल सकता हूँ ({pages}), आपके आँकड़े पढ़कर सुना सकता हूँ ({figures}), फ़ॉर्म भरने में साथ दे सकता हूँ और बटन दिखा सकता हूँ। बटन आप खुद दबाइएगा। आप सीधे अपनी बात कह सकते हैं। | I can open pages ({pages}), read out your figures ({figures}), help you fill forms and point to buttons. You press the buttons yourself. Just talk to me normally, a full sentence is fine. |
| aboutNoForms | मैं पेज खोल सकता हूँ ({pages}), आपके आँकड़े पढ़कर सुना सकता हूँ ({figures}) और बटन दिखा सकता हूँ। बटन आप खुद दबाइएगा। आप सीधे अपनी बात कह सकते हैं। | I can open pages ({pages}), read out your figures ({figures}) and point to buttons. You press the buttons yourself. Just talk to me normally, a full sentence is fine. |
| around | आप अभी {here} पर हैं। मैं आपको यहाँ ले जा सकता हूँ: {pages}। पूरा बैंक घूमकर देखना हो तो कहिए "मुझे घुमाओ"। | You are on {here} right now. I can take you to: {pages}. To be shown around the whole bank, say "show me around". |
| aroundNoHere | यहाँ ये पेज हैं: {pages}। पूरा बैंक घूमकर देखना हो तो कहिए "मुझे घुमाओ"। | This bank has these pages: {pages}. To be shown around, say "show me around". |
| notTranslated | अभी इसका अनुवाद नहीं हो पाया, इसलिए जवाब अंग्रेज़ी में है। | I couldn't translate that just now, so here it is in English. |
| miss | माफ़ कीजिए {name}, मैं ठीक से समझ नहीं पाया। अपने शब्दों में एक बार फिर बताइए, या नीचे से चुनिए। | Sorry {name}, I did not quite get that. Tell me once more in your own words, or pick one of these. |
| missAgain | कोई बात नहीं {name}, यह मुझसे नहीं हो पा रहा। नीचे से चुनिए, या हेल्पलाइन से बात कीजिए। | No worries {name}, I still cannot work that one out. Pick one of these, or the helpline can help you. |
| tourNext | आगे | Next |
| tourSkip | टूर छोड़ें | Skip tour |
| tourDone | बस इतना ही, {name}! साथी को अपने हिसाब से बदलने के लिए सेटिंग्स में "साथी सेटिंग्स" खोलिए। अब बताइए, क्या करें? | That is everything, {name}! To change how I work, open Settings and look for "Sathi settings". Now, what would you like to do? |
| welcomeBack | वापसी पर स्वागत है, {name}! | Welcome back, {name}! |
| voiceStranger | माफ़ कीजिए, मैं यह आवाज़ नहीं पहचान पा रहा। आपकी सुरक्षा के लिए बैंक की स्क्रीन पर अपने MPIN या पासवर्ड से फिर साइन इन कीजिए। मुझे वह मत बताइए। | Sorry, I do not recognise this voice. For your safety, please sign in again with your MPIN or password on the bank screen. Do not tell it to me. |
| voiceTitle | आवाज़ से पहचान | Voice recognition |
| voiceWhy | पाँच वाक्य बोलिए, ताकि साथी आपकी आवाज़ पहचान सके। आपकी रिकॉर्डिंग रखी नहीं जाती; सिर्फ़ आवाज़ के कुछ आँकड़े इसी फ़ोन या कंप्यूटर में रहते हैं, जिन्हें आप कभी भी मिटा सकते हैं। यह लॉगिन की जगह नहीं लेता। कोई और आवाज़ लगी तो बैंक आपका MPIN या पासवर्ड माँगेगा। | Say five sentences so Sathi can know your voice. Your recordings are not kept; only some numbers about your voice stay on this device, and you can delete them at any time. This does not replace signing in. If the voice sounds different, the bank will ask for your MPIN or password. |
| voiceStart | मैं सहमत हूँ, आवाज़ दर्ज करें | I agree, record my voice |
| voiceDelete | मिटाएँ | Delete |
| voiceName | आवाज़ {n} | Voice {n} |
| voiceLang | वाक्यों की भाषा | Language of the sentences |
| voiceStep | वाक्य {n} / 5 | Sentence {n} of 5 |
| voiceListen | सुनें | Listen |
| voiceRecord | माइक दबाकर वाक्य बोलिए | Tap the mic, then say the sentence |
| voiceNameAsk | जो व्यक्ति अभी बोलेगा, उसका नाम लिखिए। साथी उन्हें इसी नाम से बुलाएगा। | Type the name of the person who is about to record. Sathi will call them by it. |
| voiceNameLabel | बोलने वाले का नाम | Name of the speaker |
| voiceNamePlaceholder | रिकॉर्ड करने वाले का नाम | Name of the person recording |
| helloVoice | नमस्ते {name}! | Hello {name}! |
| micOff | माइक बंद है। बोलने के लिए दबाइए। | Microphone off. Tap to speak. |
| micListening | माइक चालू है, बोलिए। बंद करने के लिए दबाइए। | Listening, speak now. Tap to turn the microphone off. |
| tapToStop | रोकने के लिए माइक दबाइए। | Tap the mic to interrupt. |
| micSpeaking | साथी बोल रहा है। बीच में बोलने के लिए दबाइए। | Sathi is speaking. Tap to interrupt and speak. |
| hearFail | माफ़ कीजिए, अभी सुन नहीं पाया। एक बार फिर बोलिए। | Sorry, I could not hear that just now. Please say it again. |
| tapToHear | मेरी आवाज़ सुनने के लिए एक बार दबाइए। | Tap once so I can speak aloud. |
| tapToHearButton | आवाज़ सुनें | Play the reply |
| voiceNameNeeded | कृपया एक नाम लिखिए। | Please type a name. |
| voiceContinue | आगे बढ़ें | Continue |
| voiceSave | नाम सहेजें | Save name |
| voiceRenamed | नाम बदल गया। | Name saved. |
| voiceShort | वाक्य बहुत छोटा रह गया। पूरा वाक्य थोड़ा धीरे और साफ़ बोलिए। | That was too short. Please read the whole sentence, a little slower and clearer. |
| voiceOdd | यह आवाज़ बाकी से काफ़ी अलग लगी। शांत जगह पर, अपनी आम आवाज़ में, इसी वाक्य को फिर बोलिए। | That sounded quite different from the others. Please say this sentence again in your normal voice, in a quiet place. |
| voiceMore | पहचान के लिए थोड़ी और आवाज़ चाहिए। इस वाक्य को थोड़ा धीरे और पूरा बोलिए। | I need a little more speech to learn your voice. Please read this sentence once more, slowly and in full. |
| voiceRecording | बोलिए… | Speak now… |
| voiceAgain | सुनाई नहीं दिया। एक बार फिर बोलिए। | I did not catch that. Please say it once more. |
| voiceWorking | ज़रा रुकिए… | One moment… |
| voiceDone | हो गया! अब मैं आपकी आवाज़ पहचानूँगा। | Done! I will know your voice now. |
| voiceFail | यहाँ यह अभी नहीं हो पाया। | That did not work here just now. |
| tourStart | टूर शुरू करें | Start the tour |
| tourOffer | नमस्ते {name}! मैं साथी हूँ। टूर शुरू करें दबाइए, मैं बोलकर सब दिखाता हूँ। | Hello {name}! I am Sathi. Press Start the tour and I will show you around, out loud. |
| tourVoice | ऊपर का यह बटन आपकी आवाज़ पहचानना सिखाता है, ताकि मैं आपको पहचान सकूँ। | This button at the top lets you teach me your voice, so that I can recognise you. |
| close | बंद करें | Close |
| minimise | छोटा करें | Minimise |
| maximise | बड़ा करें, साइड पैनल में खोलें | Expand to a side panel |
| restore | वापस छोटा करें | Restore |
| noSecrets | कृपया अपना OTP या निजी जानकारी बोलकर न बताएँ। | Please don't say your OTP or share private information aloud. |

## B. Pack lines (the `ui` section): now → proposed

| Key | Now (hi / en) | Proposed (hi / en) |
|---|---|---|
| sathiOpen | साथी खोलें / Open Sathi | साथी से बात करें / Talk to Sathi |
| typeLabel | अपना सवाल लिखें / Type your question | यहाँ लिखकर पूछें / Or type your question |
| privacy | साथी को आपका PIN, OTP या पासवर्ड कभी नहीं चाहिए। इन्हें न बोलें। / Sathi never needs your PIN, OTP or password. Do not say them. | साथी को आपका PIN, OTP या पासवर्ड कभी नहीं चाहिए। इन्हें किसी को न बताएँ। / Sathi never needs your PIN, OTP or password. Please don't say them out loud. |
| ready | तैयार है। माइक दबाकर बोलें। / Ready. Tap the mic and speak. | मैं सुन रहा हूँ। माइक दबाकर बोलिए। / I'm ready. Tap the mic and talk to me. |
| listening | सुना जा रहा है… / Listening… | सुन रहा हूँ… / Listening… |
| speaking | बोला जा रहा है… / Speaking… | बोल रहा हूँ… / Speaking… |
| micDenied | माइक्रोफ़ोन बंद है। ब्राउज़र में अनुमति दें, या लिखकर पूछें। / The microphone is blocked. Allow it in the browser, or type instead. | माइक की अनुमति बंद है। ब्राउज़र में अनुमति दे दें, या लिखकर पूछ लें। / The mic is blocked. Allow it in your browser, or just type your question. |
| micUnavailable | कोई माइक्रोफ़ोन नहीं मिला। आप लिखकर पूछ सकते हैं। / No microphone was found. You can type instead. | माइक नहीं मिला। कोई बात नहीं, आप लिखकर पूछ सकते हैं। / I can't find a microphone. No problem, you can type instead. |
| tapMic | बोलने के लिए माइक दबाएँ / Tap the mic to speak | बोलने के लिए माइक दबाइए / Tap the mic and speak |
| noMatch | माफ़ कीजिए, यह यहाँ किसी चीज़ से मेल नहीं खाया। कृपया दूसरे तरीके से कहें। / Sorry, that did not match anything here. Please say it another way. | माफ़ कीजिए, यह मैं समझ नहीं पाया। किसी और तरह से कहेंगे? / Sorry, I didn't get that. Could you say it another way? |
| noVoice | इस ब्राउज़र में आवाज़ उपलब्ध नहीं है। आप लिख सकते हैं। / Voice is not available in this browser. You can type. | इस ब्राउज़र में आवाज़ नहीं चल रही। आप लिखकर पूछ सकते हैं। / Voice isn't working in this browser. You can type instead. |
| didNotHear | कुछ सुनाई नहीं दिया। कृपया फिर से कोशिश करें। / Nothing was heard. Please try again. | कुछ सुनाई नहीं दिया। एक बार फिर बोलिए। / I didn't hear anything. Please try again. |
| helpline | यह एक प्रोटोटाइप बैंक है। इसकी हेल्पलाइन असली नंबर नहीं है। / This is a prototype bank. Its helpline is not a real number. | यह एक प्रोटोटाइप बैंक है, इसलिए यह हेल्पलाइन नंबर असली नहीं है। / This is a prototype bank, so the helpline number isn't real. |
| greeting | नमस्ते, मैं साथी हूँ। लूमेन बैंक पर पेज खोलने, आँकड़े पढ़ने और सरल जवाब भरने में मदद मिलेगी। बटन आप दबाएँगे। यह प्रोटोटाइप है; सारा डेटा बनावटी है। / Hello, I am Sathi. On Lumen Bank I can open pages, read figures and fill simple answers. You press the buttons. This is a prototype; all data is made up. | नमस्ते, मैं साथी हूँ। लूमेन बैंक पर मैं पेज खोलने, आँकड़े पढ़ने और सरल जवाब भरने में आपका साथ दूँगा। बटन आप खुद दबाएँगे। यह एक प्रोटोटाइप है, सारा डेटा बनावटी है। / Hi, I'm Sathi. On Lumen Bank I can open pages, read out your figures and help fill simple answers. You press the buttons yourself. This is a prototype, so all the data is made up. |
| bvHint | कोई पेज या आँकड़ा बोलें, जैसे "कार्ड बिल" या "मेरा बैलेंस"। / Say a page or a figure, for example "card bill" or "my balance". | किसी पेज या आँकड़े का नाम बोलिए, जैसे "कार्ड बिल" या "मेरा बैलेंस"। / Try saying a page or a figure, like "card bill" or "my balance". |
| bvYourPress | यह बटन आप दबाएँ। साथी केवल दिखाता है। / This one is yours to press. Sathi only shows it. | यह बटन आप दबाइए। मैं बस दिखाता हूँ। / This one's yours to press. I only point to it. |
| bvSecret | कृपया रुकिए। अपना PIN, OTP या पासवर्ड न बोलें। उसे स्क्रीन पर स्वयं डालें। / Please stop. Do not say your PIN, OTP or password. Type it on the screen yourself. | रुकिए, अपना PIN, OTP या पासवर्ड मत बोलिए। उसे स्क्रीन पर खुद डालिए। / Please stop. Don't say your PIN, OTP or password out loud. Type it on the screen yourself. |
| otpWarning | OTP कभी किसी को न बताएँ, साथी या बैंक कर्मचारी को भी नहीं। / Never share an OTP with anyone, not even with Sathi or bank staff. | OTP किसी को न बताएँ, साथी को या बैंक वाले को भी नहीं। / Never share your OTP with anyone, not even Sathi or bank staff. |
| siteOpen | {page} खोला जा रहा है। / Opening {page}. | {page} खोल रहा हूँ। / Opening {page}. |
| siteMissing | यह अभी इस पेज पर नहीं है। / That is not on this page right now. | यह अभी इस पेज पर नहीं दिख रहा। / I can't see that on this page right now. |

## C. What Sathi says about a page or button (the `explain` lines): now → proposed

| Item | Now (hi / en) | Proposed (hi / en) |
|---|---|---|
| screen:home | आपका कुल बैलेंस, खाते, देय बिल और हाल की गतिविधि। / Your total balance, accounts, bills due and recent activity. | आपका कुल बैलेंस, खाते, चुकाने वाले बिल और हाल का लेन-देन। / Your total balance, your accounts, bills coming due and recent activity. |
| home-qa-pay | यह भुगतान और ट्रांसफर पेज खोलता है। इसे आप दबाएँगे। / Opens Pay & Transfer. You press it. | इससे पैसे भेजने वाला पेज खुलता है। इसे आप दबाइए। / This opens Pay & Transfer. You tap it. |
| screen:transfer | किसी सहेजे गए लाभार्थी या अपने खाते में पैसे भेजें। लाभार्थी आप चुनते हैं, पूर्वावलोकन देखकर समीक्षा दबाते हैं। / Send money to a saved payee or your own account. You choose the payee, check the preview and press Review. | किसी सेव किए हुए व्यक्ति या अपने दूसरे खाते में पैसे भेजें। किसे भेजना है आप चुनिए, जानकारी देखिए और फिर समीक्षा दबाइए। / Send money to someone you have saved, or to your own account. You pick who, check the details, then press Review. |
| t-amt | कितने रुपये भेजने हैं। / How much to send, in rupees. | कितने रुपये भेजने हैं। / How many rupees to send. |
| t-note | अपने लिए एक छोटा कारण, जैसे किराया या उपहार। / A short reason for yourself, such as rent or gift. | अपने लिए एक छोटा नोट, जैसे किराया या उपहार। / A short note for yourself, like rent or a gift. |
| transfer-review | PIN से पुष्टि करने से पहले विवरण दिखाता है। इसे आप दबाएँगे। / Shows the details before you confirm with your PIN. You press it. | PIN डालने से पहले सारी जानकारी दिखाता है। इसे आप दबाइए। / Shows all the details before you enter your PIN. You tap it. |
| screen:upi | किसी UPI ID या मोबाइल नंबर पर भुगतान करें। भुगतान से पहले दिखाया गया नाम जाँच लें। / Pay a UPI ID or mobile number. Check the name shown before you pay. | UPI ID या मोबाइल नंबर पर पैसे दें। देने से पहले स्क्रीन पर आया नाम ज़रूर देख लें। / Pay to a UPI ID or a mobile number. Check the name on the screen before you pay. |
| u-amt | कितने रुपये देने हैं। / How much to pay, in rupees. | कितने रुपये देने हैं। / How many rupees to pay. |
| u-note | एक वैकल्पिक छोटा नोट। / An optional short note. | चाहें तो एक छोटा नोट लिख सकते हैं। / You can add a short note if you like. |
| upi-pay | भुगतान के लिए आपका PIN माँगता है। इसे आप दबाएँगे। / Asks for your PIN to pay. You press it. | भुगतान के लिए आपका PIN माँगेगा। इसे आप दबाइए। / Asks for your PIN to pay. You tap it. |
| screen:bills | बिजली, ब्रॉडबैंड, मोबाइल और अन्य बिल चुकाएँ और देखें कि जल्द क्या देय है। / Pay electricity, broadband, mobile and other bills, and see what is due soon. | बिजली, ब्रॉडबैंड, मोबाइल जैसे बिल भरें और देखें कि जल्दी क्या चुकाना है। / Pay your electricity, broadband, mobile and other bills, and see what is due soon. |
| bill-electricity | बिजली बिल का फ़ॉर्म खोलता है। इसे आप दबाएँगे। / Opens the electricity bill form. You press it. | बिजली बिल का फ़ॉर्म खोलता है। इसे आप दबाइए। / Opens the electricity bill form. You tap it. |
| screen:creditcard | आपके क्रेडिट कार्ड का देय, उपलब्ध सीमा और रिवॉर्ड पॉइंट। बिल का भुगतान आप स्वयं करते हैं। / Your credit card amount due, available limit and reward points. Paying the bill is done by you. | आपके क्रेडिट कार्ड पर कितना चुकाना है, कितनी सीमा बची है और कितने रिवॉर्ड पॉइंट हैं। बिल आप खुद भरते हैं। / How much you owe on your credit card, how much limit is left and your reward points. You pay the bill yourself. |
| cc-pay | कार्ड बिल का भुगतान शुरू करता है। इसे आप दबाएँगे। / Starts the card bill payment. You press it. | कार्ड बिल का भुगतान शुरू करता है। इसे आप दबाइए। / Starts the card bill payment. You tap it. |
| screen:cards | आपका डेबिट कार्ड। फ्रीज़, ब्लॉक और सीमाएँ आपके नियंत्रण में हैं। / Your debit card. Freeze, block and limits are under your control. | आपका डेबिट कार्ड। इसे रोकना, ब्लॉक करना और सीमा तय करना आपके हाथ में है। / Your debit card. You control freezing, blocking and the limits. |
| card-freeze | आप अनफ्रीज़ करें तब तक कार्ड रोक देता है। इसे आप दबाएँगे। / Pauses the card until you unfreeze it. You press it. | जब तक आप खोलें नहीं, कार्ड रुका रहेगा। इसे आप दबाइए। / Pauses the card until you unfreeze it. You tap it. |
| screen:deposits | अपने बचत खाते से फिक्स्ड डिपॉज़िट खोलें। खोलने से पहले परिपक्वता राशि दिखाई जाती है। / Open a fixed deposit from your Savings account. The maturity amount is shown before you open it. | अपने बचत खाते से फिक्स्ड डिपॉज़िट खोलें। खोलने से पहले आपको पता चल जाता है कि अंत में कितने पैसे मिलेंगे। / Open a fixed deposit from your savings account. Before you open it, you see how much you will get at the end. |
| fd-amt | कितना जमा करना है, कम से कम दस हज़ार रुपये। / How much to deposit, at least ten thousand rupees. | कितना जमा करना है। कम से कम दस हज़ार रुपये। / How much to deposit. At least ten thousand rupees. |
| fd-ten | जमा कितने समय के लिए रखना है। / How long to keep the deposit. | जमा कितने समय के लिए रखना है। / How long to keep the deposit. |
| fd-open | जमा खोलने के लिए आपका PIN माँगता है। इसे आप दबाएँगे। / Asks for your PIN to open the deposit. You press it. | जमा खोलने के लिए आपका PIN माँगेगा। इसे आप दबाइए। / Asks for your PIN to open the deposit. You tap it. |
| screen:loans | आपका मौजूदा लोन और पहले से स्वीकृत पर्सनल लोन। हर आँकड़ा तय लोन शर्तों से आता है। / Your current loan and a pre-approved personal loan. Every figure comes from the fixed loan terms. | आपका मौजूदा लोन और पहले से मंज़ूर पर्सनल लोन। सारे आँकड़े तय लोन शर्तों से ही आते हैं। / Your current loan and a pre-approved personal loan. Every figure comes from the fixed loan terms. |
| ln-amt | यह स्लाइडर आप खिसकाते हैं। दस-दस हज़ार रुपये के चरण। / A slider: you move it. Steps of ten thousand rupees. | यह स्लाइडर आप खुद खिसकाइए। दस-दस हज़ार रुपये के कदम में चलता है। / A slider that you move yourself, in steps of ten thousand rupees. |
| ln-ten | यह स्लाइडर आप खिसकाते हैं। / A slider: you move it. | यह स्लाइडर आप खुद खिसकाइए। / A slider that you move yourself. |
| tenure | ज़्यादा महीने मतलब छोटी किस्त। / More months means a smaller EMI. | महीने ज़्यादा हों तो किस्त छोटी हो जाती है। / More months means a smaller EMI. |
| ln-purpose | लोन किसलिए है। / What the loan is for. | लोन किसलिए चाहिए। / What the loan is for. |
| loan-apply | PIN से स्वीकार करने के लिए ऑफ़र दिखाता है। इसे आप दबाएँगे। / Shows the offer to accept with your PIN. You press it. | PIN डालकर मंज़ूर करने के लिए ऑफ़र दिखाता है। इसे आप दबाइए। / Shows the offer, which you accept with your PIN. You tap it. |
| screen:rewards | आपके रिवॉर्ड पॉइंट और उनसे मिलने वाले ऑफ़र। / Your reward points and the offers you can use them for. | आपके रिवॉर्ड पॉइंट और उनसे मिलने वाले ऑफ़र। / Your reward points and the offers you can use them on. |
| rewards-redeem-o5 | ऑफ़र के लिए आपके पॉइंट इस्तेमाल करता है। इसे आप दबाएँगे। / Uses your points for the offer. You press it. | इस ऑफ़र के लिए आपके पॉइंट इस्तेमाल करता है। इसे आप दबाइए। / Uses your points on this offer. You tap it. |

## D. Said by the code with fixed pieces

- Reading a figure: "{label}: {value}" (the value is read as words, e.g. "एक लाख बीस हज़ार रुपये").
- "Opening {page}." / "{page} खोल रहा हूँ।"
- Answers to side questions come from the bank's own Q&A in the pack (none in Lumen yet).
- Replies in other languages (Bengali, Tamil, Kannada...) are translated from these lines by the server, so they inherit this tone.
