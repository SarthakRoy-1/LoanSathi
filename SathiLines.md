# Everything Sathi says (2026-12-09)
Three groups. **A** is built into Sathi (already rewritten in `web/src/embed/strings.ts`). **B** and **C** live in each bank's pack (Lumen's shown, from the engine); the proposals are for the partner to put in the pack template, so every generated bank speaks this way.
Rules used for "natural": short sentences; words people say aloud (not "देय", "स्वयं", "पूर्वावलोकन", "लाभार्थी"); contractions in English; one idea per sentence; polite but warm ("आप खुद दबाइए", not "इसे आप दबाएँगे"); no robotic labels like "Speaking…". Hindi keeps the masculine "मैं ... सकता हूँ" as before; if the chosen voice is female, change to neutral phrasing or switch the voice.
The name Sathi is respelled for the voice in code (`forVoice`), see commit 03018dd.

## A. Built into Sathi (now in these words)

| Key | Hindi | English |
|---|---|---|
| basicVoice | अभी साधारण आवाज़ चल रही है। | Using the basic voice for now. |
| basicMatch | अभी सरल पहचान चल रही है। | Using simpler matching for now. |
| sarvamNotice | बेहतर आवाज़ चालू है। इसके लिए आपकी आवाज़ Sarvam नाम की बाहरी सेवा तक जाती है। | Better voice is on. Your voice is sent to Sarvam, an outside service, to make this work. |
| aiNotice | आपकी बात समझने के लिए आपके शब्द OpenRouter की भाषा-मॉडल सेवा को भेजे जाते हैं। | To understand you, your words are sent to OpenRouter, an AI language service. |
| notTranslated | अभी इसका अनुवाद नहीं हो पाया, इसलिए जवाब अंग्रेज़ी में है। | I couldn't translate that just now, so here it is in English. |
| close | बंद करें | Close |
| noSecrets | OTP या निजी जानकारी बोलिए मत। | Please don't say your OTP or private details. |
| start | ठीक है, मैं एक-एक करके पूछता हूँ और भरता जाता हूँ। जो भी भरूँगा, आपको स्क्रीन पर दिखेगा। | Sure. I'll ask one thing at a time and fill it in. You'll see each answer on the screen. |
| ask | {label} बताइए। | What's the {label}? |
| askAgain | माफ़ कीजिए, ठीक से सुनाई नहीं दिया। {label} एक बार फिर बताइए। | Sorry, I didn't catch that. Could you say the {label} again? |
| askChoice | {label} बताइए। इनमें से कोई एक: {options}। | What's the {label}? You can pick one of these: {options}. |
| skipped | ठीक है, इसे छोड़ देते हैं। | No problem, skipping it. |
| refused | {label} मैं नहीं भरता। यह आप खुद लिख दीजिए। | I don't fill in {label}. Please type that one yourself. |
| missing | यह फ़ॉर्म मुझे इस पेज पर नहीं दिख रहा। | I can't find that form on this page. |
| review | अब मैं सब एक बार पढ़कर सुनाता हूँ। आप हर डिब्बा देखते चलिए। | Now I'll read it all back. Check each box as I go. |
| item | {label}: {value}। | {label}: {value}. |
| confirm | सब सही है न? "हाँ" कहेंगे तो यही रहेगा। कुछ बदलना हो तो "नहीं" कहिए, या "रद्द" कहिए। | Is everything right? Say yes to keep it, or no if you want to change something. You can also say cancel. |
| whichChange | क्या बदलना है? उसका नाम बोलिए। या "रद्द" कहिए, तो सब पहले जैसा हो जाएगा। | What would you like to change? Say its name, or say cancel and I'll put everything back. |
| finished | ठीक है, सब भर गया। जब आप तैयार हों, चमकता हुआ बटन खुद दबा दीजिए। उसे मैं कभी नहीं दबाता। | All set. Everything stays filled in. When you're ready, press the lit button yourself. I never press it. |
| cancelled | रद्द कर दिया। सब डिब्बे पहले जैसे हैं। | Cancelled. The boxes are back to how they were. |
| gaveUp | माफ़ कीजिए, मैं समझ नहीं पाया। डिब्बे पहले जैसे कर दिए हैं, आप खुद लिख सकते हैं। | Sorry, I couldn't get that. I've put the boxes back, so you can type it yourself. |
| notSure | मुझे समझ नहीं आया कौन सा डिब्बा। उसका नाम बोलिए, या "रद्द" कहिए। | I'm not sure which one you mean. Say its name, or say cancel. |
| about | मैं पेज खोल सकता हूँ ({pages}), आपके आँकड़े पढ़कर सुना सकता हूँ ({figures}), फ़ॉर्म भरने में साथ दे सकता हूँ और बटन दिखा सकता हूँ। बटन आप खुद दबाइएगा। आप सीधे अपनी बात कह सकते हैं। | I can open pages ({pages}), read out your figures ({figures}), help you fill forms and point to buttons. You press the buttons yourself. Just talk to me normally, a full sentence is fine. |
| aboutNoForms | मैं पेज खोल सकता हूँ ({pages}), आपके आँकड़े पढ़कर सुना सकता हूँ ({figures}) और बटन दिखा सकता हूँ। बटन आप खुद दबाइएगा। आप सीधे अपनी बात कह सकते हैं। | I can open pages ({pages}), read out your figures ({figures}) and point to buttons. You press the buttons yourself. Just talk to me normally, a full sentence is fine. |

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
