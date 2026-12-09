// Two pages with a button of the same name ("Apply now" on Home and on Loans): Sathi lights the one on the page the customer is on.
import { describe, expect, it } from 'vitest'
import { choices } from '../server/keyed.ts'
import { intentReply, siteAsk } from '../web/src/embed/siteVoice.ts'
import type { Pack } from '../web/src/journey.ts'
import { sitePack } from './sitePack.ts'

function twoApplies(): Pack {
  const pack = sitePack()
  const site = pack.site!
  site.pages.push({ id: 'loans', path: '#loans', title: { hi: 'लोन', en: 'Loans' }, phrases: { hi: ['लोन'], en: ['loans'] } })
  const apply = { hi: 'आवेदन शुरू करें', en: 'Apply now' }
  site.buttons = [
    ...(site.buttons ?? []),
    { page: 'home', selector: '#start', label: apply, phrases: { hi: [], en: ['apply now', 'i want a loan'] } },
    { page: 'loans', selector: '#loans-start', label: apply, phrases: { hi: [], en: ['start application'] } },
  ]
  return pack
}

describe('a button that two pages share by name', () => {
  const pack = twoApplies()
  const lit = (reply: ReturnType<typeof siteAsk>) => (reply?.kind === 'light' ? reply.item.selector : reply?.kind)

  it('is the one on the page the customer is on, by phrase matching', () => {
    expect(lit(siteAsk(pack, 'en', 'apply now', '1800', 'loans'))).toBe('#loans-start')
    expect(lit(siteAsk(pack, 'en', 'apply now', '1800', 'home'))).toBe('#start')
    // From another page, the first one the pack lists.
    expect(lit(siteAsk(pack, 'en', 'apply now', '1800', 'bills'))).toBe('#start')
  })

  it('is the one on the page the customer is on, when the model picked the other', () => {
    expect(lit(intentReply(pack, 'en', 'light:#start', '1800', 'loans'))).toBe('#loans-start')
    expect(lit(intentReply(pack, 'en', 'light:#start', '1800', 'home'))).toBe('#start')
    expect(lit(intentReply(pack, 'en', 'light:#loans-start', '1800', 'bills'))).toBe('#loans-start')
    expect(lit(intentReply(pack, 'en', 'light:#start', '1800'))).toBe('#start')
  })

  it('tells the model which page each button is on', () => {
    const what = Object.fromEntries(choices(pack).map((c) => [c.id, c.what]))
    expect(what['light:#start']).toContain('on the page "Home" (home)')
    expect(what['light:#loans-start']).toContain('on the page "Loans" (loans)')
    expect(what['read:#balance']).toContain('on the page "Home"')
  })
})

describe('what Sathi says it can do', () => {
  it('offers to fill forms only when the bank has forms for it', () => {
    const withForms = sitePack()
    const without = sitePack()
    without.site!.forms = []
    const said = (pack: Pack) => { const reply = siteAsk(pack, 'en', 'what can you do', '1800'); return reply?.kind === 'say' ? reply.say : '' }
    expect(said(withForms)).toContain('help you fill forms')
    expect(said(without)).not.toContain('form')
    expect(said(without)).toContain('point to buttons')
  })
})
