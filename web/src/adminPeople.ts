// The admins screen: list, add, remove, and change your own password.
import { el } from './dom.ts'
import { call, why } from './adminCall.ts'
import { button, confirmDialog, failField, field, modal, pageHead, skeleton, stopOnError, toast } from './adminUi.ts'

function addAdminDialog(done: () => void) {
  modal('Add an admin', (close) => {
    const email = el('input', { type: 'email', required: true, autocomplete: 'off', placeholder: 'name@company.example' })
    const password = el('input', { type: 'password', required: true, minLength: 12, autocomplete: 'new-password' })
    const again = el('input', { type: 'password', required: true, autocomplete: 'new-password' })
    const submit = button('Add admin', 'primary')
    submit.type = 'submit'
    const form = el('form', { noValidate: true }, field('Email', email), field('Password', password, '12 or more characters. Share it with them safely.'), field('Type the password again', again),
      el('div', { className: 'dialog-foot' }, button('Cancel', 'ghost', close), submit))
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      failField(email); failField(password); failField(again)
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())) return failField(email, 'Enter a valid email.'), email.focus()
      if (password.value.length < 12) return failField(password, 'Use 12 or more characters.'), password.focus()
      if (again.value !== password.value) return failField(again, 'The two passwords are not the same.'), again.focus()
      submit.disabled = true
      const { status, data } = await call('admins', { email: email.value, password: password.value })
      submit.disabled = false
      if (status !== 200) return failField(email, why(data)), email.focus()
      close()
      toast('Admin added.')
      done()
    })
    return [form]
  })
}

function passwordCard() {
  const current = el('input', { type: 'password', required: true, autocomplete: 'current-password' })
  const next = el('input', { type: 'password', required: true, minLength: 12, autocomplete: 'new-password' })
  const again = el('input', { type: 'password', required: true, autocomplete: 'new-password' })
  const submit = button('Change password', 'primary')
  submit.type = 'submit'
  const form = el('form', { className: 'form narrow', noValidate: true }, field('Current password', current), field('New password', next, '12 or more characters. You will be signed out after.'), field('Type the new password again', again),
    el('div', { className: 'form-foot' }, submit))
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    failField(current); failField(next); failField(again)
    if (!current.value) return failField(current, 'Enter your current password.'), current.focus()
    if (next.value.length < 12) return failField(next, 'Use 12 or more characters.'), next.focus()
    if (again.value !== next.value) return failField(again, 'The two passwords are not the same.'), again.focus()
    submit.disabled = true
    const { status, data } = await call('password', { current: current.value, next: next.value })
    submit.disabled = false
    if (status === 200) return void window.dispatchEvent(new CustomEvent('sathi-signed-out', { detail: 'Password changed. Sign in with the new one.' }))
    if (data.error === 'passwordWrong') return failField(current, why(data)), current.focus()
    failField(next, why(data))
  })
  return el('section', { className: 'card' }, el('h2', { textContent: 'Your password' }), form)
}

export async function adminsView(view: HTMLElement) {
  const head = pageHead('Admins', 'People who can sign in here.', button('Add admin', 'primary', () => addAdminDialog(() => void draw()), 'add'))
  const draw = async () => {
    view.replaceChildren(head, skeleton(3))
    const result = await call('admins')
    if (stopOnError(view, head, [result], draw, why)) return
    const admins = result.data.admins as string[]
    const rows = admins.map((email) => {
      const self = email === result.data.me
      const reason = self ? 'You cannot remove yourself.' : admins.length <= 1 ? 'The last admin cannot be removed.' : ''
      const remove = button('Remove', 'danger small', async () => {
        if (!(await confirmDialog(`Remove ${email}?`, 'They are signed out at once.', 'Remove'))) return
        const r = await call('admins/remove', { email })
        if (r.status !== 200) return toast(why(r.data), 'error')
        toast('Admin removed.')
        void draw()
      })
      if (reason) { remove.disabled = true; remove.title = reason; remove.setAttribute('aria-label', `Remove ${email}. ${reason}`) }
      return el('li', { className: 'person' }, el('span', { className: 'avatar', textContent: email.charAt(0).toUpperCase() }),
        el('span', { className: 'person-email', textContent: email }), ...(self ? [el('span', { className: 'tag', textContent: 'You' })] : []),
        el('span', { className: 'grow' }), reason && !self ? el('span', { className: 'muted small-text', textContent: reason }) : document.createTextNode(''), remove)
    })
    view.replaceChildren(head, el('section', { className: 'card flush' }, el('ul', { className: 'people' }, ...rows)), passwordCard())
  }
  await draw()
}
