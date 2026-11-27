import './styles.css'
import { fieldError, findOffer, KFS_KEYS, validatePack } from './journey.ts'
import type { Field, Lang, Pack } from './journey.ts'
import { el } from './dom.ts'
import { icon } from './icons.ts'
import { mountSathi } from './sathi/widget.ts'
import { homePage, loanSummary, progress, safetyCard, siteFooter, topBar } from './site.ts'

const app = document.querySelector<HTMLElement>('#app')!
const header = document.querySelector<HTMLElement>('#site-header')!
const footer = document.querySelector<HTMLElement>('#site-footer')!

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
  showSummary()
}

/** The loan card under the form follows the choices as they are made. */
function showSummary() {
  const summary = loanSummary(pack, lang, values)
  document.getElementById('summary-slot')?.replaceChildren(...(summary ? [summary] : []))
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
  // A choice list is focused through its first button.
  if (firstBad) (firstBad.tagName === 'SELECT' ? (firstBad.nextElementSibling!.firstElementChild as HTMLElement) : firstBad).focus()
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
  input.oninput = () => {
    setValue(field.id, input instanceof HTMLInputElement && input.type === 'checkbox' ? (input.checked ? 'yes' : '') : input.value)
    // An old "required" message must not stay under a field that was just changed.
    error.textContent = ''
    input.removeAttribute('aria-invalid')
  }

  if (field.type === 'select') return choiceChips(field, input as HTMLSelectElement, error)

  const caption = el('label', { htmlFor: field.id, textContent: label })
  const note = field.id === 'otp' ? [el('p', { className: 'hint', textContent: t('otpNote') })] : []
  return field.type === 'checkbox'
    ? el('div', { className: 'field' }, el('div', { className: 'check' }, input, caption), error)
    : el('div', { className: 'field' }, caption, input, ...note, error)
}

/** Tap targets for a choice. The hidden select stays the value that Sathi and the form read and write. */
function choiceChips(field: Field, select: HTMLSelectElement, error: HTMLElement): HTMLElement {
  select.hidden = true
  const name = el('span', { id: `${field.id}-label`, className: 'label', textContent: field.label[lang] })
  const chips = field.options!.map((option) => {
    const chip = el('button', { type: 'button', className: 'chip', textContent: option.label[lang] })
    chip.dataset.value = option.value
    chip.onclick = () => {
      select.value = option.value
      select.dispatchEvent(new Event('input'))
    }
    return chip
  })
  const mark = () => chips.forEach((chip) => chip.setAttribute('aria-pressed', String(chip.dataset.value === select.value)))
  mark()
  select.addEventListener('input', mark)
  const group = el('div', { className: 'chips' }, ...chips)
  group.setAttribute('role', 'group')
  group.setAttribute('aria-labelledby', name.id)
  group.setAttribute('aria-describedby', error.id)
  return el('div', { className: 'field' }, name, select, group, error)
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

function setLang(next: Lang) {
  lang = next
  render()
}

function render() {
  document.documentElement.lang = lang
  const screen = pack.screens[step]
  header.replaceChildren(topBar(pack, lang, step > 0 && screen ? () => go(step - 1) : null, (next) => {
    setLang(next)
    document.getElementById('lang')?.focus()
  }))
  footer.replaceChildren(...siteFooter(pack, lang))
  const heading = el('h1', { tabIndex: -1, textContent: !screen ? t('doneTitle') : step === 0 ? t('heroTitle') : screen.title[lang] })

  if (!screen) {
    const again = el('button', { type: 'button', className: 'button', textContent: t('restart') })
    again.onclick = () => {
      values = {}
      go(0)
    }
    app.replaceChildren(el('div', { className: 'page' }, el('div', { className: 'card finished' }, icon('check'), heading, el('p', { textContent: t('doneText') }), again)))
    sathi?.refresh()
    return
  }

  const form = el('form', { noValidate: true }, ...(screen.id === 'kfs' ? [kfsTable()] : []), ...screen.fields.map(control))
  form.onsubmit = (event) => {
    event.preventDefault()
    submit()
  }
  const intro = el('p', { className: 'intro', textContent: screen.explain[lang] })

  if (step === 0) {
    app.replaceChildren(...homePage(pack, lang, heading, intro, form, () => document.getElementById('sathi-button')?.click()))
  } else {
    // The last screen has the full table, so the short summary would only repeat it.
    const summary = screen.id === 'kfs' ? [] : [el('div', { id: 'summary-slot' })]
    app.replaceChildren(el('div', { className: 'page' }, progress(pack, lang, step), el('div', { className: 'card' }, heading, intro, form), ...summary, safetyCard(pack, lang)))
    showSummary()
  }
  sathi?.refresh()
}

try {
  const response = await fetch('/journey.json')
  if (!response.ok) throw new Error(`journey.json returned ${response.status}`)
  pack = await response.json()
  const errors = validatePack(pack)
  if (errors.length) throw new Error(errors.join('; '))
  render()
  sathi = mountSathi({ pack, setLang, screen: () => pack.screens[step], lang: () => lang, values: () => values })
  sathi.refresh()
} catch (error) {
  console.error(error)
  app.replaceChildren(el('p', { className: 'error page', textContent: 'The loan journey could not be loaded. Please reload the page.' }))
}
