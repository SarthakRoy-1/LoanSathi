// Settings of this Sathi: its public address and whether the keys are set (never their values).
import { el } from './dom.ts'
import { call, why } from './adminCall.ts'
import { icon } from './adminIcons.ts'
import { copyButton, pageHead, skeleton, stopOnError } from './adminUi.ts'

export async function settingsView(view: HTMLElement) {
  const head = pageHead('Settings', 'How this Sathi is set up. Edit these in the server\'s .env.')
  const draw = async () => {
    view.replaceChildren(head, skeleton(3))
    const result = await call('status')
    if (stopOnError(view, head, [result], draw, why)) return
    const { publicUrl, sarvam, openrouter } = result.data as { publicUrl?: string; sarvam?: boolean; openrouter?: boolean }
    const badge = (set?: boolean) => el('span', { className: `pill ${set ? 'connected' : 'waiting'}` }, icon(set ? 'check_circle' : 'info', 14), el('span', { textContent: set ? 'Set' : 'Not set' }))
    const key = (name: string, help: string, set?: boolean) => el('li', { className: 'key-row' }, el('div', {}, el('strong', { textContent: name }), el('p', { className: 'sub', textContent: help })), badge(set))
    view.replaceChildren(head,
      el('section', { className: 'card' }, el('h2', { textContent: 'Public address' }),
        el('p', { className: 'sub', textContent: 'Bank pages load sathi.js from here.' }),
        el('div', { className: 'code inline' }, el('code', { textContent: publicUrl ?? 'unknown' }), copyButton(() => publicUrl ?? ''))),
      el('section', { className: 'card' }, el('h2', { textContent: 'Keys' }),
        el('ul', { className: 'keys' }, key('Sarvam', 'Speech', sarvam), key('OpenRouter', 'Language model', openrouter)),
        el('p', { className: 'hint', textContent: 'Keys live in .env on the server and are never shown here. Each bank turns them on in its own Settings; a switch has no effect until its key is set.' })))
  }
  await draw()
}
