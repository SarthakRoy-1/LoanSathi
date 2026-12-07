// Texts only the keyed mode and form filling need, in both languages. Everything else comes from the bank's pack.
import type { Text } from '../journey.ts'

export const WORDS = {
  basicVoice: { hi: 'सामान्य आवाज़ इस्तेमाल हो रही है।', en: 'Using basic voice.' },
  basicMatch: { hi: 'सामान्य पहचान इस्तेमाल हो रही है।', en: 'Using basic understanding.' },
  sarvamNotice: { hi: 'बेहतर आवाज़ चालू है: आपकी आवाज़ तीसरे पक्ष (Sarvam) की सेवा को भेजी जाती है।', en: 'Better voice is on: your voice is sent to a third party (Sarvam).' },
  aiNotice: { hi: 'आपके शब्द समझने के लिए एक भाषा मॉडल (OpenRouter) को भेजे जाते हैं।', en: 'Your words are sent to a language model (OpenRouter) to understand them.' },
  noSecrets: { hi: 'OTP या निजी जानकारी न बोलें।', en: 'Do not say your OTP or private details.' },
} satisfies Record<string, Text>
