// Small pieces every admin screen uses: toasts, dialogs, copy buttons, fields, pills, skeletons. Text goes in with textContent only.
import { el } from './dom.ts'
import { icon } from './adminIcons.ts'
import type { IconName } from './adminIcons.ts'

/** A button with an icon in front of its text. */
export const button = (text: string, cls: string, onclick?: (event: MouseEvent) => unknown, iconName?: IconName) =>
  el('button', { type: 'button', className: `btn ${cls}`, onclick }, ...(iconName ? [icon(iconName, 18)] : []), el('span', { textContent: text }))

// ---- a button that answers at once ----------------------------------------------------------------------------
const resting = new WeakMap<HTMLButtonElement, { parts: Node[]; timer: number }>()
function face(node: HTMLButtonElement, ...parts: Node[]) {
  const was = resting.get(node) ?? { parts: [...node.childNodes], timer: 0 }
  clearTimeout(was.timer)
  resting.set(node, was)
  node.classList.remove('done')
  node.replaceChildren(...parts)
  return was
}
/** Puts the button's own words back. */
export function rest(node: HTMLButtonElement) {
  const was = resting.get(node)
  if (!was) return
  face(node, ...was.parts)
  resting.delete(node)
  node.style.minWidth = ''
}
/** The same button says it is working while the server is asked. */
export async function busy<T>(node: HTMLButtonElement, label: string, work: () => Promise<T>): Promise<T> {
  node.style.minWidth = `${node.offsetWidth}px`
  node.disabled = true
  node.setAttribute('aria-busy', 'true')
  face(node, el('span', { textContent: label }))
  try {
    return await work()
  } finally {
    node.disabled = false
    node.removeAttribute('aria-busy')
    rest(node)
  }
}
/** The same button says it worked, with one pulse. Call it only after the server said so. */
export function succeeded(node: HTMLButtonElement, label: string) {
  node.style.minWidth = `${node.offsetWidth}px`
  const was = face(node, icon('check_circle', 18), el('span', { textContent: label }))
  node.classList.add('done')
  was.timer = window.setTimeout(() => rest(node), 2000)
}

// ---- toasts -------------------------------------------------------------------------------------------------
let region: HTMLElement | undefined
export function toast(text: string, kind: 'ok' | 'error' = 'ok') {
  // One polite live region, created once, so screen readers hear each message.
  region ??= document.body.appendChild(el('div', { className: 'toasts', role: 'status' }))
  // The same message again replaces the one showing, so clicks do not stack identical lines.
  for (const old of region.children) if (old.textContent === text) old.remove()
  const node = el('div', { className: `toast ${kind}` }, icon(kind === 'ok' ? 'check_circle' : 'error', 20), el('span', { textContent: text }))
  region.append(node)
  setTimeout(() => node.remove(), kind === 'ok' ? 3500 : 6000)
}

// ---- copy ---------------------------------------------------------------------------------------------------
export function copyButton(text: () => string, label = 'Copy') {
  const node = el('button', { type: 'button', className: 'btn ghost small' }, icon('content_copy', 16), el('span', { textContent: label }))
  node.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text())
      succeeded(node, 'Copied')
    } catch {
      toast('Copy is blocked here. Select the text and copy it by hand.', 'error')
    }
  })
  return node
}

/** A block of code with a copy button. */
export const codeBlock = (text: string) =>
  el('div', { className: 'code' }, el('pre', { tabIndex: 0, textContent: text }), copyButton(() => text))

// ---- fields -------------------------------------------------------------------------------------------------
/** A labelled box with room for a hint and an inline error. */
export function field(label: string, input: HTMLElement, hint?: string) {
  const id = input.id || `f${Math.random().toString(36).slice(2, 9)}`
  input.id = id
  const parts: Node[] = [el('label', { htmlFor: id, textContent: label }), input]
  if (hint) {
    parts.push(el('p', { className: 'hint', id: `${id}-hint`, textContent: hint }))
    input.setAttribute('aria-describedby', `${id}-hint`)
  }
  parts.push(el('p', { className: 'field-error', id: `${id}-err`, hidden: true }))
  return el('div', { className: 'field' }, ...parts)
}

/** Shows (or clears, with no text) the error under one box. */
export function failField(input: HTMLElement, text = '') {
  const box = input.closest('.field')?.querySelector<HTMLElement>('.field-error')
  if (!box) return
  box.textContent = text
  box.hidden = !text
  input.toggleAttribute('aria-invalid', Boolean(text))
  const hint = `${input.id}-hint`
  input.setAttribute('aria-describedby', `${text ? `${input.id}-err ` : ''}${input.getAttribute('aria-describedby')?.includes(hint) ? hint : ''}`.trim())
}

/** An on/off switch with its label and a line of help. */
export function switchRow(label: string, help: string) {
  const input = el('input', { type: 'checkbox', className: 'switch', role: 'switch' })
  input.id = `s${Math.random().toString(36).slice(2, 9)}`
  const row = el('div', { className: 'switch-row' },
    el('div', {}, el('label', { htmlFor: input.id, textContent: label }), el('p', { className: 'hint', textContent: help })), input)
  return { row, input }
}

// ---- pills, banners, empty and loading states ----------------------------------------------------------------
const STATUS: Record<string, [string, IconName]> = { waiting: ['Waiting for pairing', 'link'], connected: ['Connected', 'check_circle'], disabled: ['Disabled', 'cancel'] }
export function pill(status: string) {
  const [text, name] = STATUS[status] ?? [status, 'info']
  return el('span', { className: `pill ${status}` }, icon(name, 14), el('span', { textContent: text }))
}

export const errorBanner = (message: string, retry?: () => void) =>
  el('div', { className: 'banner', role: 'alert' }, icon('warning', 20), el('p', { textContent: message }), ...(retry ? [button('Try again', 'ghost small', retry, 'refresh')] : []))

export const emptyState = (iconName: IconName, title: string, text: string, action?: Node) =>
  el('div', { className: 'empty' }, el('div', { className: 'empty-mark' }, icon(iconName, 28)), el('h3', { textContent: title }), el('p', { textContent: text }), ...(action ? [action] : []))

/** Grey bars while a screen loads. */
export const skeleton = (rows = 4) =>
  el('div', { className: 'skeleton', 'aria-hidden': 'true' } as Record<string, unknown>, ...Array.from({ length: rows }, () => el('div', { className: 'bar' })))

export const pageHead = (title: string, sub: string, ...actions: Node[]) =>
  el('div', { className: 'page-head' }, el('div', {}, el('h1', { textContent: title }), el('p', { className: 'sub', textContent: sub })), el('div', { className: 'actions' }, ...actions))

// ---- dialogs ------------------------------------------------------------------------------------------------
/** A modal <dialog>: Esc and the backdrop close it, and focus goes back to where it was. */
export function modal(title: string, build: (close: () => void) => Node[], cls = '') {
  const dialog = el('dialog', { className: `dialog ${cls}`.trim() })
  const close = () => dialog.close()
  dialog.setAttribute('aria-labelledby', 'dlg-title')
  dialog.append(el('div', { className: 'dialog-head' }, el('h2', { id: 'dlg-title', textContent: title }),
    el('button', { type: 'button', className: 'icon-btn', ariaLabel: 'Close', onclick: close }, icon('close', 20))), ...build(close))
  dialog.addEventListener('click', (event) => { if (event.target === dialog) close() })
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
  dialog.addEventListener('close', () => { dialog.remove(); if (opener?.isConnected) opener.focus() })
  document.body.append(dialog)
  dialog.showModal()
  // The first box takes the cursor, not the Close button (a confirm dialog keeps its Cancel button, set by autofocus).
  if (!dialog.querySelector('[autofocus]')) dialog.querySelector<HTMLElement>('input, select, textarea')?.focus()
  return dialog
}

/** Asks first, for anything that ends something. Resolves true only on the confirm button. */
export function confirmDialog(title: string, message: string, confirmText: string, danger = true): Promise<boolean> {
  return new Promise((resolve) => {
    let yes = false
    const dialog = modal(title, (close) => [el('p', { className: 'dialog-text', textContent: message }),
      el('div', { className: 'dialog-foot' }, Object.assign(button('Cancel', 'ghost', close), { autofocus: true }),
        button(confirmText, danger ? 'danger' : 'primary', () => { yes = true; close() }))], 'narrow')
    dialog.addEventListener('close', () => resolve(yes))
  })
}

// ---- tabs ---------------------------------------------------------------------------------------------------
/** Tabs whose panels stay alive when hidden, so a half-typed form or a shown code is not lost. Arrow keys move between tabs. */
export function tabs(items: { id: string; label: string; panel: Node; icon?: IconName }[]) {
  const uid = Math.random().toString(36).slice(2, 7)
  const buttons = items.map((item) => el('button', { type: 'button', className: 'tab', role: 'tab', id: `${uid}-${item.id}`, textContent: item.label }))
  const panels = items.map((item, i) => el('div', { className: 'tab-panel', role: 'tabpanel', hidden: i > 0 }, item.panel))
  const select = (index: number, focus = false) => {
    buttons.forEach((b, i) => {
      b.setAttribute('aria-selected', String(i === index))
      b.tabIndex = i === index ? 0 : -1
      panels[i].hidden = i !== index
      panels[i].setAttribute('aria-labelledby', b.id)
    })
    if (focus) buttons[index].focus()
  }
  buttons.forEach((b, i) => {
    b.addEventListener('click', () => select(i))
    b.addEventListener('keydown', (event) => {
      const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
      if (step) { event.preventDefault(); select((i + step + buttons.length) % buttons.length, true) }
      if (event.key === 'Home') { event.preventDefault(); select(0, true) }
      if (event.key === 'End') { event.preventDefault(); select(buttons.length - 1, true) }
    })
  })
  select(0)
  return el('div', { className: 'tabs' }, el('div', { className: 'tablist', role: 'tablist' }, ...buttons), ...panels)
}

/** Shows an error banner in place of the screen when any call failed. True means "stop, it is showing". */
export function stopOnError(view: HTMLElement, head: Node, results: { status: number; data: Record<string, unknown> }[], retry: () => void, say: (d: Record<string, unknown>) => string) {
  const bad = results.find((r) => r.status !== 200)
  if (bad) view.replaceChildren(head, errorBanner(say(bad.data), retry))
  return Boolean(bad)
}
