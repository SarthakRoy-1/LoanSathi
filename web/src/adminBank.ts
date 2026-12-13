// One bank: connect steps, settings, journey pack and the danger zone.
import { packTimes } from './adminBanks.ts'
import { el } from './dom.ts'
import { call, why } from './adminCall.ts'
import type { Result } from './adminCall.ts'
import { icon } from './adminIcons.ts'
import type { Bank } from './adminBanks.ts'
import { clock, timeEl } from './adminTime.ts'
import { tabTitle } from './adminTitle.ts'
import { busy, button, codeBlock, confirmDialog, copyButton, emptyState, errorBanner, failField, field, pill, rest, skeleton, stopOnError, succeeded, switchRow, tabs, toast } from './adminUi.ts'

type Settings = { voice: boolean; lang: string; helpline: string; name: string; buttonSide: string; buttonOffset: number; buttonDrag: boolean; voiceChoice: boolean; sarvam: boolean; ai: boolean }
type KeyStatus = { sarvam?: boolean; openrouter?: boolean }
const TEN_MINUTES = 10 * 60_000

/** A list of what the server did not accept, one line each. */
const problems = (lines: string[]) => el('div', { className: 'problems', role: 'alert' }, el('strong', { textContent: lines.length > 1 ? `${lines.length} things to fix` : 'One thing to fix' }),
  el('ul', {}, ...lines.map((line) => el('li', { textContent: line }))))

function connectPanel(bank: Bank, publicUrl: string) {
  const envLines = `SATHI_URL=${publicUrl}\nSATHI_SITE_ID=${bank.id}\nSATHI_PAIRING_CODE=<paste the code from step 2>\nPUBLIC_ORIGIN=${bank.origin}`
  const script = `<script src="${publicUrl}/sathi.js" data-token="PAGE_TOKEN" defer></script>`

  const box = el('div', { className: 'code-box', hidden: true })
  let timer = 0
  const showCode = (code: string) => {
    window.clearInterval(timer)
    const expires = Date.now() + TEN_MINUTES
    const left = el('span', { className: 'countdown', textContent: clock(TEN_MINUTES) })
    const copy = copyButton(() => code)
    box.replaceChildren(
      el('p', { className: 'code-label', textContent: 'Pairing code' }),
      el('div', { className: 'code-row' }, el('output', { className: 'code-value', textContent: code }), copy),
      el('p', { className: 'code-note' }, icon('warning', 16), el('span', { textContent: 'Shown once. Copy it now.' }),
        el('span', { className: 'grow' }), document.createTextNode('Expires in '), left))
    box.hidden = false
    timer = window.setInterval(() => {
      if (!box.isConnected) return window.clearInterval(timer)
      const remaining = expires - Date.now()
      if (remaining > 0) return void (left.textContent = clock(remaining))
      window.clearInterval(timer)
      box.classList.add('expired')
      box.replaceChildren(el('p', { className: 'code-note' }, icon('warning', 16), el('span', { textContent: 'That code has expired. Make a new one.' })))
    }, 1000)
    box.classList.remove('expired')
  }
  const make = button(bank.status === 'waiting' ? 'Make a pairing code' : 'Make a new pairing code', 'primary', async (event) => {
    const { status, data } = await busy(event.currentTarget as HTMLButtonElement, 'Making a code…', () => call(`banks/${bank.id}/code`, {}))
    if (status !== 200) return toast(why(data), 'error')
    showCode(String(data.code))
    box.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, 'key')

  const step = (n: number, title: string, text: string, ...body: Node[]) =>
    el('li', { className: 'step' }, el('span', { className: 'step-n', textContent: String(n) }),
      el('div', { className: 'step-body' }, el('h3', { textContent: title }), el('p', { className: 'sub', textContent: text }), ...body))
  return el('ol', { className: 'steps' },
    step(1, "Add to the bank server's .env", 'Tell the bank server where Sathi is, which bank it is and its own exact web address.', codeBlock(envLines)),
    step(2, 'Make a pairing code', 'The bank server spends it once, within 10 minutes, to get its own key.', make, box),
    step(3, 'Put the script on each page', 'The bank server asks Sathi for a page token and puts it in place of PAGE_TOKEN.', codeBlock(script)))
}

function settingsPanel(bank: Bank, keys: KeyStatus) {
  const voice = switchRow('Voice', 'Off means typed questions only.')
  const drag = switchRow('Let visitors drag the button', 'Visitors can move the round Sathi button anywhere on the page, and it stays where they put it. Off keeps it in the corner chosen below.')
  // Either switch can be set now; it takes effect only once the server has the key.
  const keyed = (label: string, help: string, set?: boolean) => switchRow(label, `${help} ${set ? 'The key is set on the server.' : 'Key not set on the server, so this has no effect yet.'}`)
  const better = keyed('Use better voice (Sarvam)', "Speech goes to Sarvam, a third party, for a clearer voice and listening. Visitors are told on the card.", keys.sarvam)
  const ai = keyed('Use AI understanding (OpenRouter)', "A language model picks which of the pack's own pages, figures or buttons a request means. What a visitor says is sent to OpenRouter. Figures are always read from the page.", keys.openrouter)
  const lang = el('select', {}, el('option', { value: 'en', textContent: 'English' }), el('option', { value: 'hi', textContent: 'Hindi' }))
  const helpline = el('input', { maxLength: 80, placeholder: "Empty: the pack's helpline", autocomplete: 'off' })
  const name = el('input', { maxLength: 30, placeholder: "Empty: the pack's name for Sathi", autocomplete: 'off' })
  const side = el('select', {}, el('option', { value: 'right', textContent: 'Bottom right' }), el('option', { value: 'left', textContent: 'Bottom left' }))
  const offset = el('input', { type: 'number', min: '0', max: '200', step: '1', inputMode: 'numeric' })
  const save = button('Save settings', 'primary')
  save.type = 'submit'
  const errors = el('div')
  // Changes not yet saved: said next to the button, and the browser asks before the page is closed.
  let dirty = false
  const unsaved = el('span', { className: 'muted', role: 'status' })
  const markDirty = () => { dirty = true; unsaved.textContent = 'You have unsaved changes.'; if (save.classList.contains('done')) rest(save) }
  const markClean = () => { dirty = false; unsaved.textContent = '' }
  window.addEventListener('beforeunload', (event) => { if (dirty && unsaved.isConnected) event.preventDefault() })
  window.addEventListener('hashchange', () => { if (dirty && unsaved.isConnected === false) toast('Unsaved settings were discarded.', 'error'); dirty = false }, { once: true })
  const choice = switchRow('Let visitors choose the voice and tone', "The bank's own settings page offers a choice of Sathi voices (male and female) and a speaking tone (calm, friendly, brisk). Part of better voice: it turns off with it. Off keeps one standard voice.")
  // The voice choice belongs to better voice: turning better voice off turns it off too, but turning better voice on leaves it as it was.
  choice.row.classList.add('sub-switch')
  const sync = () => {
    if (!better.input.checked) choice.input.checked = false
    choice.input.disabled = !better.input.checked
  }
  better.input.addEventListener('change', sync)
  // Where the button sits is rarely changed, so it is folded away.
  const placement = el('details', { className: 'more' }, el('summary', { textContent: 'Button placement' }),
    field('Button position', side, 'Which corner the round Sathi button sits in.'),
    field('Button lift (px)', offset, 'Moves the button up from the bottom, 0 to 200, to clear a bottom navigation bar.'))
  const form = el('form', { className: 'form', noValidate: true }, voice.row, drag.row, better.row, choice.row, ai.row,
    field('Default language', lang, 'What Sathi speaks first. Visitors can switch.'),
    field('Helpline', helpline, 'Shown when Sathi cannot help.'),
    field('Name shown for Sathi', name),
    placement,
    errors, el('div', { className: 'form-foot' }, save, unsaved))
  form.addEventListener('input', markDirty)
  form.addEventListener('change', markDirty)
  const holder = el('div', {}, skeleton(4))
  const load = async () => {
    holder.replaceChildren(skeleton(4))
    const { status, data } = await call(`banks/${bank.id}/settings`)
    if (status !== 200) return void holder.replaceChildren(errorBanner(why(data), load))
    const s = data as unknown as Settings
    voice.input.checked = s.voice
    drag.input.checked = Boolean(s.buttonDrag)
    choice.input.checked = Boolean(s.voiceChoice)
    better.input.checked = s.sarvam
    ai.input.checked = s.ai
    sync()
    lang.value = s.lang
    helpline.value = s.helpline
    name.value = s.name
    side.value = s.buttonSide
    offset.value = String(s.buttonOffset)
    holder.replaceChildren(form)
    markClean()
  }
  void load()
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    errors.replaceChildren(); failField(helpline); failField(name); failField(offset)
    const lift = Number(offset.value)
    if (offset.value.trim() === '' || !Number.isInteger(lift) || lift < 0 || lift > 200) return failField(offset, 'A whole number from 0 to 200.'), (placement.open = true), offset.focus()
    if (helpline.value.length > 80) return failField(helpline, 'Up to 80 characters.'), helpline.focus()
    if (name.value.length > 30) return failField(name, 'Up to 30 characters.'), name.focus()
    const { status, data } = await busy(save, 'Saving…', () => call(`banks/${bank.id}/settings`, { voice: voice.input.checked, lang: lang.value, helpline: helpline.value, name: name.value, buttonSide: side.value, buttonOffset: lift, buttonDrag: drag.input.checked, voiceChoice: choice.input.checked, sarvam: better.input.checked, ai: ai.input.checked }))
    if (status === 200) return markClean(), succeeded(save, 'Saved'), toast('Settings saved.')
    const lines = (data.errors as string[] | undefined) ?? [why(data)]
    errors.replaceChildren(problems(lines))
  })
  return holder
}

function packPanel(bank: Bank) {
  const text = el('textarea', { rows: 14, spellcheck: false, className: 'mono', placeholder: '{ "id": "…", … }', ariaLabel: 'Journey pack JSON' })
  const picked = el('span', { className: 'muted', textContent: 'No file chosen' })
  const input = el('input', { type: 'file', accept: '.json,application/json', hidden: true })
  const choose = button('Choose a .json file', 'ghost', () => input.click(), 'upload_file')
  const errors = el('div')
  const save = button('Save pack', 'primary')
  save.type = 'submit'
  const take = (file: File | undefined) => {
    if (!file) return
    if (file.size > 500_000) return void errors.replaceChildren(problems(['That file is over 500 KB. A journey pack is smaller than that.']))
    const reader = new FileReader()
    reader.onload = () => { text.value = String(reader.result ?? ''); picked.textContent = file.name; errors.replaceChildren() }
    reader.onerror = () => errors.replaceChildren(problems(['That file could not be read.']))
    reader.readAsText(file)
  }
  input.addEventListener('change', () => take(input.files?.[0]))
  // The pack now kept for this bank is shown in the box, so it can be read or edited before a new one replaces it.
  void call(`banks/${bank.id}/pack`).then(({ status, data }) => {
    if (status === 200 && typeof data.pack === 'string' && !text.value) { text.value = data.pack; picked.textContent = 'Current saved pack' }
  })
  const drop = el('div', { className: 'dropzone' }, el('div', { className: 'file-row' }, choose, picked, input), el('p', { className: 'hint', textContent: 'Or drag a .json file here.' }), text)
  for (const name of ['dragenter', 'dragover']) drop.addEventListener(name, (event) => { event.preventDefault(); drop.classList.add('dropping') })
  for (const name of ['dragleave', 'drop']) drop.addEventListener(name, () => drop.classList.remove('dropping'))
  drop.addEventListener('drop', (event) => { event.preventDefault(); take((event as DragEvent).dataTransfer?.files[0]) })
  const form = el('form', { className: 'form', noValidate: true },
    el('p', { className: 'sub' }, ...packTimes(bank).flatMap((line, i) => (i ? [document.createTextNode(' · '), line] : [line]))),
    el('p', { className: 'sub', textContent: "The journey pack holds the bank's steps, wording and figures. It is checked before it is kept, and saving replaces the old one." }),
    drop, errors, el('div', { className: 'form-foot' }, save))
  text.addEventListener('input', () => rest(save))
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    errors.replaceChildren()
    if (!text.value.trim()) return void errors.replaceChildren(problems(['Choose a file or paste the pack first.']))
    try { JSON.parse(text.value) } catch (error) { return void errors.replaceChildren(problems([`That is not valid JSON: ${(error as Error).message}`])) }
    const { status, data } = await busy(save, 'Checking and saving…', () => call(`banks/${bank.id}/pack`, { pack: text.value }))
    if (status === 200) return succeeded(save, 'Saved'), toast('Journey pack saved.')
    errors.replaceChildren(problems((data.errors as string[] | undefined) ?? [why(data)]))
  })
  return form
}

function factsPanel(bank: Bank) {
  const text = el('textarea', { rows: 16, maxLength: 20_000, ariaLabel: 'Source of truth', placeholder: 'Branches and timings, rates, fees, rules, how to do things…' })
  const input = el('input', { type: 'file', accept: '.txt,.md,text/plain', hidden: true })
  const saved = el('p', { className: 'sub' })
  const errors = el('div')
  const save = button('Save', 'primary')
  save.type = 'submit'
  input.addEventListener('change', () => {
    const file = input.files?.[0]
    if (!file) return
    if (file.size > 80_000) return void errors.replaceChildren(problems(['That file is too large. Keep it under 20,000 letters.']))
    void file.text().then((read) => { text.value = read.slice(0, 20_000); errors.replaceChildren(); rest(save) })
  })
  void call(`banks/${bank.id}/facts`).then(({ status, data }) => {
    if (status !== 200) return
    if (!text.value) text.value = String(data.text ?? '')
    if (typeof data.updated === 'number') saved.replaceChildren(document.createTextNode('Saved '), timeEl(data.updated))
  })
  const form = el('form', { className: 'form', noValidate: true },
    el('p', { className: 'sub', textContent: "What Sathi may answer customers' questions from, in any language. It says it does not know rather than go beyond this and the journey pack. Needs AI understanding on. Never put customer data here." }),
    saved, el('div', { className: 'file-row' }, button('Choose a text file', 'ghost', () => input.click(), 'upload_file'), input), text, errors, el('div', { className: 'form-foot' }, save))
  text.addEventListener('input', () => rest(save))
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    errors.replaceChildren()
    const { status, data } = await busy(save, 'Saving…', () => call(`banks/${bank.id}/facts`, { text: text.value }))
    if (status === 200) return succeeded(save, 'Saved'), saved.replaceChildren('Saved just now'), toast('Source of truth saved.')
    errors.replaceChildren(problems((data.errors as string[] | undefined) ?? [why(data)]))
  })
  return form
}

function dangerPanel(bank: Bank, reload: (ok: string) => void) {
  const row = (title: string, text: string, label: string, confirmTitle: string, confirmText: string, path: string, ok: string) =>
    el('div', { className: 'danger-row' }, el('div', {}, el('h3', { textContent: title }), el('p', { className: 'sub', textContent: text })),
      button(label, 'danger', async (event) => {
        const pressed = event.currentTarget as HTMLButtonElement
        if (!(await confirmDialog(confirmTitle, confirmText, label))) return
        const { status, data } = await busy(pressed, 'Working…', () => call(`banks/${bank.id}/${path}`, {}))
        if (status !== 200) return toast(why(data), 'error')
        reload(ok)
      }))
  return el('div', { className: 'danger-zone' },
    row('Disconnect', "Ends the connection. The bank's key and page tokens stop working until it pairs again with a new code.", 'Disconnect',
      `Disconnect ${bank.name}?`, 'Its key stops working until it pairs again.', 'disconnect', 'Bank disconnected.'),
    row('Disable', 'Sathi stops on this bank\'s pages. A new pairing code turns it back on.', 'Disable',
      `Disable ${bank.name}?`, 'Sathi stops on its pages until you make a new pairing code.', 'disable', 'Bank disabled.'))
}

export async function bankView(view: HTMLElement, id: number) {
  const back = el('a', { className: 'crumb', href: '#/banks' }, icon('arrow_back', 16), document.createTextNode('Banks'))
  const draw = async (ok = '') => {
    view.replaceChildren(back, skeleton(5))
    const [banks, keys] = await Promise.all([call('banks'), call('status')]) as Result[]
    if (stopOnError(view, back, [banks, keys], () => void draw(), why)) return
    const bank = (banks.data.banks as Bank[]).find((b) => b.id === id)
    if (!bank) return void view.replaceChildren(back, emptyState('account_balance', 'Bank not found', 'It may have been removed.', el('a', { className: 'btn primary', href: '#/banks', textContent: 'All banks' })))
    document.title = tabTitle(bank.name)
    const head = el('div', { className: 'page-head' }, el('div', {},
      el('div', { className: 'title-row' }, el('h1', { textContent: bank.name }), pill(bank.status)),
      el('p', { className: 'sub' }, el('span', { className: 'mono', textContent: bank.origin }), document.createTextNode(` · site ${bank.id} · paired `),
        bank.paired ? timeEl(bank.paired) : document.createTextNode('not yet'))))
    view.replaceChildren(back, head, el('div', { className: 'card' }, tabs([
      { id: 'connect', label: 'Connect', panel: connectPanel(bank, String(keys.data.publicUrl ?? '')) },
      { id: 'settings', label: 'Settings', panel: settingsPanel(bank, keys.data as KeyStatus) },
      { id: 'facts', label: 'Source of truth', panel: factsPanel(bank) },
      { id: 'pack', label: 'Journey pack', panel: packPanel(bank) },
      { id: 'danger', label: 'Danger zone', panel: dangerPanel(bank, (message) => void draw(message)) }])))
    if (ok) toast(ok)
  }
  await draw()
}
