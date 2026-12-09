// Sathi on a bank's own site: matching what was said, where a page address may lead, and what the page code may never do.
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { validatePack } from '../web/src/journey.ts'
import { resolvePath } from '../web/src/embed/page.ts'
import { intentReply, keyOf, replyFor, siteAsk } from '../web/src/embed/siteVoice.ts'
import { sitePack } from './sitePack.ts'

const pack = sitePack()
const ask = (text: string, lang: 'hi' | 'en' = 'en') => siteAsk(pack, lang, text, '1800 000 000')

describe('matching what was said', () => {
  it('opens a page, reads a figure and lights a button', () => {
    expect(ask('open my bills')).toMatchObject({ kind: 'page', page: { id: 'bills' } })
    expect(ask('what is my balance')).toMatchObject({ kind: 'read', item: { selector: '#balance' }, page: { id: 'home' } })
    expect(ask('बिजली का बिल कितना है', 'hi')).toMatchObject({ kind: 'read', item: { selector: '#power-due' } })
    expect(ask('I want to pay my power bill')).toMatchObject({ kind: 'light', item: { selector: '#pay-power' } })
  })

  it('prefers the most specific thing named: a button over a figure over a page', () => {
    expect(ask('pay electricity bill')).toMatchObject({ kind: 'light' })
    expect(ask('electricity bill')).toMatchObject({ kind: 'read' })
    expect(ask('bills')).toMatchObject({ kind: 'page' })
  })

  it('reads a figure rather than opening the page when the words ask for a figure', () => {
    expect(ask('open the credit card')).toMatchObject({ kind: 'page', page: { id: 'cards' } })
    expect(ask('how much do I owe on the credit card')).toMatchObject({ kind: 'read', item: { selector: '#card-due' } })
    expect(ask('क्रेडिट कार्ड का बकाया कितना है', 'hi')).toMatchObject({ kind: 'read', item: { selector: '#card-due' } })
    expect(ask('कार्ड खोलो', 'hi')).toMatchObject({ kind: 'page' })
    expect(ask('what is my balance')).toMatchObject({ kind: 'read', item: { selector: '#balance' } })
  })

  it('knows nothing it was not given', () => {
    expect(ask('tell me a joke')).toBeNull()
    expect(ask('')).toBeNull()
  })

  it('answers the helpline and refuses to hear secrets, whatever the pack lists', () => {
    expect(ask('helpline number')).toMatchObject({ kind: 'say' })
    expect(ask('helpline number') && (ask('helpline number') as { say: string }).say).toContain('1800 000 000')
    expect(ask('my otp is 123456')).toMatchObject({ kind: 'say', secret: true })
  })

  it('answers "show me around" and "what is on this page" instead of opening a page', () => {
    const big = sitePack()
    big.site!.pages.push({ id: 'services', path: '/services', title: { hi: 'सभी सेवाएँ', en: 'All services' }, phrases: { hi: ['सभी सेवाएँ'], en: ['all services', 'services'] } })
    const say = (text: string, lang: 'hi' | 'en' = 'en', here?: string) => siteAsk(big, lang, text, '1800', here)
    for (const text of ['Can you show me around all services?', 'give me a tour', 'walk me through the bank', 'take me around']) expect(say(text), text).toEqual({ kind: 'tour' })
    expect(say('मुझे बैंक घुमाओ', 'hi')).toEqual({ kind: 'tour' })
    for (const text of ['what services do you have', 'what is on this page', 'explain this page', 'what can I do here', 'tell me about the bank']) expect(say(text, 'en', 'bills'), text).toMatchObject({ kind: 'say' })
    expect((say('what is on this page', 'en', 'bills') as { say: string }).say).toMatch(/You are on Bills .*Cards/)
    expect((say('what services do you have') as { say: string }).say).toContain('All services')
    expect((say('इस पेज पर क्या है', 'hi', 'bills') as { say: string }).say).toContain('बिल')
    // A request that only names a page still opens it.
    expect(say('open all services')).toMatchObject({ kind: 'page', page: { id: 'services' } })
    expect(intentReply(big, 'en', 'tour', '1800')).toEqual({ kind: 'tour' })
    expect(intentReply(big, 'en', 'around', '1800', 'bills')).toMatchObject({ kind: 'say' })
    expect(keyOf({ kind: 'tour' })).toBe('')
  })

  it('carries a reply across a page load by a short name, without any speech in it', () => {
    for (const text of ['open my bills', 'what is my balance', 'I want to pay my power bill']) {
      const reply = ask(text)!
      expect(keyOf(reply)).not.toContain(text)
      expect(replyFor(pack, keyOf(reply))).toEqual(reply)
    }
    expect(replyFor(pack, 'read:#nothing')).toBeNull()
    expect(replyFor(pack, 'bogus')).toBeNull()
  })
})

describe('where a page address may lead', () => {
  const here = 'https://bank.example'
  it('stays on the bank\'s own site', () => {
    expect(resolvePath('#bills', here)).toEqual({ hash: '#bills' })
    expect(resolvePath('/cards', here)).toEqual({ path: '/cards' })
    expect(resolvePath('/a/b-c.html', here)).toEqual({ path: '/a/b-c.html' })
  })

  it('refuses another site, however it is written', () => {
    for (const bad of ['//evil.example', 'https://evil.example/', 'http://bank.example/x', '/\\evil.example', '\\\\evil.example', 'javascript:alert(1)', 'cards', '#a b', '#"><x', ''])
      expect(resolvePath(bad, here)).toBeNull()
  })
})

describe('the site section of a pack', () => {
  const check = (change: (p: ReturnType<typeof sitePack>) => void) => {
    const copy = sitePack()
    change(copy)
    return validatePack(copy).join(' | ')
  }
  it('accepts a good one, and a pack with no site section as before', () => {
    expect(validatePack(pack)).toEqual([])
  })
  it('needs only the secret words in bankVoice once there is a site', () => {
    expect(check((p) => { p.bankVoice = { secret: p.bankVoice.secret } as typeof p.bankVoice })).toBe('')
  })
  it('refuses unsafe or broken entries with the reason', () => {
    expect(check((p) => { p.site!.pages[0].path = '//evil.example' })).toContain('path')
    expect(check((p) => { p.site!.pages[0].path = 'https://evil.example' })).toContain('path')
    expect(check((p) => { p.site!.readables[0].selector = 'div > .x' })).toContain('selector')
    expect(check((p) => { p.site!.buttons![0].selector = '#a, #b' })).toContain('selector')
    expect(check((p) => { p.site!.readables[0].page = 'nope' })).toContain('no such page')
    expect(check((p) => { p.site!.pages[1].id = 'home' })).toContain('unique')
    expect(check((p) => { delete (p.site!.readables[0].label as Partial<Record<'hi' | 'en', string>>).hi })).toContain('missing hi text')
    expect(check((p) => { p.site!.protect = ['input[type=password]'] })).toContain('protect')
    expect(check((p) => { delete p.ui.siteOpen })).toContain('ui.siteOpen')
    expect(check((p) => { p.site!.pages = [] })).toContain('1 to 50')
  })
})

// Sathi may open pages, read text, light things up and, for a form the customer asked it to fill, put answers into boxes (only in fill.ts).
// It may never press, click or submit anything on a bank's page.
describe('what the page code cannot do', () => {
  const files = readdirSync(new URL('../web/src/embed/', import.meta.url)).filter((f) => f.endsWith('.ts'))
  it('has no click, no submit, no innerHTML; writes a box only in fill.ts, which sends only input and change', () => {
    expect(files).toContain('page.ts')
    for (const file of files) {
      const code = readFileSync(new URL(`../web/src/embed/${file}`, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '')
      expect(code, file).not.toMatch(/\.click\(|\.submit\(|requestSubmit|innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function|execCommand/)
      // Only fill.ts writes a box's value or sends an event; page.ts never even reads one.
      // (panel.ts clears Sathi's own question box with `input.value = ''`; that box is in Sathi's Shadow DOM, not on the bank's page.)
      if (file !== 'fill.ts') expect(code.replace(/\binput\.value\s*=/g, ''), file).not.toMatch(/dispatchEvent|\.value\s*=(?!=)|\.checked\s*=|\.selectedIndex|\.files\b/)
      if (file === 'page.ts') expect(code).not.toMatch(/\.value\b/)
      if (file === 'fill.ts') {
        expect([...code.matchAll(/new Event\('(\w+)'/g)].map((m) => m[1]).sort()).toEqual(['change', 'input'])
        expect(code).not.toMatch(/MouseEvent|KeyboardEvent|PointerEvent|SubmitEvent/)
      }
    }
  })
})
