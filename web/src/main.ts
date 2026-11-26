import './styles.css'
import { fieldError, findOffer, KFS_KEYS, LANGS, validatePack } from './journey.ts'
import type { Field, Lang, Pack } from './journey.ts'
import { el } from './dom.ts'
import { mountSathi } from './sathi/widget.ts'

const app = document.querySelector<HTMLElement>('#app')!
const badge = document.querySelector<HTMLElement>('.demo-badge')!

// Everything the user enters stays in memory only.
let values: Record<string, string> = {}
let step = 0
let lang: Lang = 'en'
let pack: Pack
let sathi: ReturnType<typeof mountSathi> | undefined

const t = (key: string) => pack.ui[key][lang]

function setValue(id: string, value: string) {
  // Changing the loan terms withdraws any consent already given for the old terms.
  if ((id === 'loan_amount' || id === 'tenure') && values[id] !== value) {
    delete values.mandate_consent
    delete values.kfs_consent
  }
  values[id] = value
}

function go(next: number) {
  step = next
  render()
  app.querySelector('h1')?.focus()
}

function submit() {
  const fields = pack.screens[step].fields
  let firstBad: HTMLElement | null = null
  for (const field of fields) {
    const key = fieldError(field, values[field.id] ?? '')
    const message = document.getElementById(`${field.id}-error`)
    if (!message) continue
    message.textContent = key ? t(key) : ''
    const control = document.getElementById(field.id)!
    control.setAttribute('aria-invalid', String(Boolean(key)))
    if (key) firstBad ??= control
  }
  if (firstBad) firstBad.focus()
  else go(step + 1)
}

function control(field: Field): HTMLElement {
  const label = field.label[lang]
  const error = el('p', { id: `${field.id}-error`, className: 'error' })
  error.setAttribute('role', 'alert')

  if (field.type === 'button') return el('button', { id: field.id, type: 'submit', className: 'button', textContent: label })

  if (field.type === 'upload') {
    const button = el('button', { id: field.id, type: 'button', className: 'button secondary', textContent: values[field.id] ? t('attached') : label })
    button.onclick = () => {
      setValue(field.id, 'sample-statement')
      button.textContent = t('attached')
      error.textContent = ''
    }
    button.setAttribute('aria-describedby', error.id)
    return el('div', { className: 'field' }, button, error)
  }

  if (field.type === 'info') {
    return el('div', { className: 'field', id: field.id }, el('span', { textContent: label }), el('strong', { textContent: field.value ?? '' }))
  }

  let input: HTMLInputElement | HTMLSelectElement
  if (field.type === 'select') {
    const select = document.createElement('select')
    select.append(new Option(t('choose'), ''))
    for (const option of field.options!) select.append(new Option(option.label[lang], option.value))
    select.value = values[field.id] ?? ''
    input = select
  } else {
    const box = document.createElement('input')
    if (field.type === 'checkbox') {
      box.type = 'checkbox'
      box.checked = values[field.id] === 'yes'
    } else {
      Object.assign(box, { type: 'text', value: values[field.id] ?? '', autocomplete: 'off', maxLength: 80 })
      if (field.type === 'number' || field.id === 'otp') box.inputMode = 'numeric'
    }
    input = box
  }
  input.id = field.id
  input.setAttribute('aria-describedby', error.id)
  input.oninput = () =>
    setValue(field.id, input instanceof HTMLInputElement && input.type === 'checkbox' ? (input.checked ? 'yes' : '') : input.value)

  const caption = el('label', { htmlFor: field.id, textContent: label })
  return field.type === 'checkbox'
    ? el('div', { className: 'field' }, el('div', { className: 'check' }, input, caption), error)
    : el('div', { className: 'field' }, caption, input, error)
}

function kfsTable(): HTMLElement {
  const offer = findOffer(pack, values.loan_amount, values.tenure)!
  const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
  const rows = KFS_KEYS.map((key) => {
    const shown = key === 'interestRate' || key === 'apr' ? `${offer.kfs[key]}%` : money.format(offer.kfs[key])
    return el('tr', {}, el('th', { scope: 'row', textContent: t(key) }), el('td', { textContent: shown }))
  })
  return el('table', { id: 'kfs_table' }, el('tbody', {}, ...rows))
}

function languagePicker(): HTMLElement {
  const select = el('select', { id: 'lang' })
  for (const code of LANGS) select.append(el('option', { value: code, textContent: pack.languages[code] }))
  select.value = lang
  select.onchange = () => {
    lang = select.value as Lang
    render()
    document.getElementById('lang')?.focus()
  }
  return el('div', { className: 'language' }, el('label', { htmlFor: 'lang', textContent: t('language') }), select)
}

function render() {
  document.documentElement.lang = lang
  badge.textContent = t('demoBadge')
  const screen = pack.screens[step]
  const heading = el('h1', { tabIndex: -1, textContent: screen ? screen.title[lang] : t('doneTitle') })

  if (!screen) {
    const again = el('button', { type: 'button', className: 'button', textContent: t('restart') })
    again.onclick = () => {
      values = {}
      go(0)
    }
    app.replaceChildren(languagePicker(), heading, el('p', { textContent: t('doneText') }), again)
    sathi?.refresh()
    return
  }

  const form = el('form', { noValidate: true }, ...(screen.id === 'kfs' ? [kfsTable()] : []), ...screen.fields.map(control))
  form.onsubmit = (event) => {
    event.preventDefault()
    submit()
  }
  const parts: HTMLElement[] = [languagePicker(), heading, el('p', { textContent: screen.explain[lang] }), form]
  if (step > 0) {
    const back = el('button', { type: 'button', className: 'button link', textContent: t('back') })
    back.onclick = () => go(step - 1)
    parts.push(back)
  }
  parts.push(el('p', { className: 'helpline', textContent: `${t('helpline')}: ${pack.helpline}` }))
  app.replaceChildren(...parts)
  sathi?.refresh()
}

try {
  const response = await fetch('/journey.json')
  if (!response.ok) throw new Error(`journey.json returned ${response.status}`)
  pack = await response.json()
  const errors = validatePack(pack)
  if (errors.length) throw new Error(errors.join('; '))
  render()
  sathi = mountSathi({ pack, screen: () => pack.screens[step], lang: () => lang, values: () => values })
  sathi.refresh()
} catch (error) {
  console.error(error)
  app.replaceChildren(el('p', { className: 'error', textContent: 'The loan journey could not be loaded. Please reload the page.' }))
}
