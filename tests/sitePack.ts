// A made-up bank pack with a site section, for the tests: the sample pack plus the pages, figures and buttons of a small site.
import { readFileSync } from 'node:fs'
import type { Pack } from '../web/src/journey.ts'

export function sitePack(): Pack {
  const pack: Pack = JSON.parse(readFileSync(new URL('../web/public/journey.json', import.meta.url), 'utf8'))
  pack.site = {
    pages: [
      { id: 'home', path: '#home', title: { hi: 'होम', en: 'Home' }, phrases: { hi: ['होम'], en: ['home'] } },
      { id: 'bills', path: '/#bills', title: { hi: 'बिल', en: 'Bills' }, phrases: { hi: ['बिल'], en: ['bills', 'my bills'] } },
      { id: 'cards', path: '/cards', title: { hi: 'कार्ड', en: 'Cards' }, phrases: { hi: ['कार्ड', 'क्रेडिट कार्ड'], en: ['cards', 'my card', 'credit card'] } },
    ],
    readables: [
      { page: 'home', selector: '#balance', label: { hi: 'बैलेंस', en: 'Balance' } },
      { page: 'bills', selector: '#power-due', label: { hi: 'बिजली का बिल', en: 'Electricity bill' }, phrases: { hi: ['बिजली'], en: ['power bill', 'electricity'] } },
      { page: 'cards', selector: '#card-due', label: { hi: 'कार्ड का बकाया', en: 'Card amount due' }, phrases: { hi: ['बकाया'], en: ['owe', 'card due'] } },
    ],
    buttons: [{ page: 'bills', selector: '#pay-power', label: { hi: 'बिजली बिल भरें', en: 'Pay electricity bill' }, phrases: { hi: ['बिजली भरना'], en: ['pay my power bill'] } }],
    protect: ['#otp'],
    forms: [{
      id: 'pay', page: 'bills', label: { hi: 'भुगतान फ़ॉर्म', en: 'Payment form' }, phrases: { hi: ['बिल भरने का फ़ॉर्म'], en: ['payment form', 'pay form'] },
      fields: [
        { selector: '#payee', label: { hi: 'नाम', en: 'Name' }, type: 'text', required: true, phrases: { hi: ['पाने वाला'], en: ['payee'] } },
        { selector: '#amount', label: { hi: 'रकम', en: 'Amount' }, type: 'number', required: true },
        { selector: '#purpose', label: { hi: 'मकसद', en: 'Purpose' }, type: 'select', options: [
          { value: 'rent', label: { hi: 'किराया', en: 'Rent' } }, { value: 'power', label: { hi: 'बिजली', en: 'Electricity' }, phrases: { hi: [], en: ['power', 'light bill'] } }] },
      ],
      submit: '#pay-submit',
    }],
  }
  return pack
}
