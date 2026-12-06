// What the admin pages share: calling the admin API and showing what came back. Text goes in with textContent only.
import { el } from './dom.ts'

export type Result = { status: number; data: Record<string, unknown> }

export async function call(path: string, body?: unknown): Promise<Result> {
  try {
    const response = await fetch(`/api/admin/${path}`, body === undefined
      ? undefined
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    return { status: response.status, data: await response.json().catch(() => ({})) }
  } catch {
    return { status: 0, data: { error: 'offline' } }
  }
}

// What the server's error codes mean to a person.
const WHY: Record<string, string> = {
  badName: 'Give the bank a name (up to 80 characters).',
  badOrigin: 'Use the exact web address only, like https://bank.example (http only for localhost), and one not already added.',
  badAdmin: 'Use a valid email that is not already an admin, and a password of 12 or more characters.',
  cannotRemove: 'You cannot remove yourself or the last admin.',
  passwordWrong: 'The current password is not right.',
  offline: 'Sathi cannot be reached. Check that the server is running.',
  tooManyTries: 'Too many tries. Wait 15 minutes.',
}
export const why = (data: Record<string, unknown>) =>
  (data.errors as string[] | undefined)?.join('; ') ?? WHY[String(data.error)] ?? 'That did not work. Try again.'

export const say = (text: string, cls = 'error') => el('p', { className: cls, textContent: text, role: cls === 'error' ? 'alert' : 'status' })

/** Asks first, then runs: for anything that ends something. */
export const sure = (question: string, run: () => unknown) => () => { if (confirm(question)) void run() }

/** A labelled box. */
export const field = (label: string, input: HTMLElement) => {
  input.id = input.id || `f${Math.random().toString(36).slice(2)}`
  return el('div', {}, el('label', { htmlFor: input.id, textContent: label }), input)
}
