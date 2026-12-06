// Sathi on a bank's own site, with no keys: what was said becomes one of a few harmless replies.
// Nothing here touches the page. The panel opens a page, reads a figure or lights a button, and that is all it can do.
import { score } from '../sathi/match.ts'
import { normalize } from '../sathi/text.ts'
import type { Lang, Pack, Phrases, SiteItem, SitePage } from '../journey.ts'

export type SiteReply =
  | { kind: 'say'; say: string; secret?: boolean }
  | { kind: 'page'; page: SitePage }
  | { kind: 'read'; page: SitePage; item: SiteItem }
  | { kind: 'light'; page: SitePage; item: SiteItem }

/** Fills {name} places in a text from the pack. */
export const fill = (text: string, words: Record<string, string>) => text.replace(/\{(\w+)\}/g, (_, name) => words[name] ?? '')

/** The label counts as a phrase too, so a pack need not repeat it. */
const named = (label: { hi: string; en: string }, phrases?: Phrases): Phrases =>
  ({ hi: [label.hi, ...(phrases?.hi ?? [])], en: [label.en, ...(phrases?.en ?? [])] })

export function siteAsk(pack: Pack, lang: Lang, text: string, helpline: string): SiteReply | null {
  const said = normalize(text)
  const site = pack.site
  if (!said || !site) return null
  if (score(said, pack.bankVoice.secret)) return { kind: 'say', say: pack.ui.bvSecret[lang], secret: true }
  if (score(said, pack.commands.help)) return { kind: 'say', say: `${pack.ui.helpline[lang]}: ${helpline}` }

  const page = (id: string) => site.pages.find((p) => p.id === id)!
  // A button is the most specific thing a person can ask for, then a figure, then a page. The longest matching phrase wins.
  const options: { points: number; rank: number; reply: SiteReply }[] = [
    ...(site.buttons ?? []).map((item) => ({ points: score(said, named(item.label, item.phrases)), rank: 3, reply: { kind: 'light', page: page(item.page), item } as SiteReply })),
    ...site.readables.map((item) => ({ points: score(said, named(item.label, item.phrases)), rank: 2, reply: { kind: 'read', page: page(item.page), item } as SiteReply })),
    ...site.pages.map((p) => ({ points: score(said, named(p.title, p.phrases)), rank: 1, reply: { kind: 'page', page: p } as SiteReply })),
  ]
  const [best] = options.filter((o) => o.points).sort((a, b) => b.points - a.points || b.rank - a.rank)
  return best?.reply ?? null
}

/** A short name for a reply that needs a page, so it can be carried across a page load. Holds no speech. */
export const keyOf = (reply: SiteReply) =>
  reply.kind === 'say' ? '' : reply.kind === 'page' ? `page:${reply.page.id}` : `${reply.kind}:${reply.item.selector}`

export function replyFor(pack: Pack, key: string): SiteReply | null {
  const site = pack.site
  const [kind, id] = key.split(':')
  if (!site || !id) return null
  const page = (name: string) => site.pages.find((p) => p.id === name)
  if (kind === 'page') {
    const found = page(id)
    return found ? { kind: 'page', page: found } : null
  }
  const item = (kind === 'light' ? site.buttons ?? [] : kind === 'read' ? site.readables : []).find((i) => i.selector === id)
  const where = item && page(item.page)
  return item && where ? ({ kind, page: where, item } as SiteReply) : null
}
