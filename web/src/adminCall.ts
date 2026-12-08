// What the admin pages share: calling the admin API and turning its error codes into plain words.

export type Result = { status: number; data: Record<string, unknown> }

export async function call(path: string, body?: unknown): Promise<Result> {
  try {
    const response = await fetch(`/api/admin/${path}`, body === undefined
      ? undefined
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    // A lost session anywhere sends the person back to the sign-in screen.
    if (response.status === 401 && path !== 'login') window.dispatchEvent(new Event('sathi-signed-out'))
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
  busy: 'Sathi is busy for a moment. Try again in a few seconds.',
}
export const why = (data: Record<string, unknown>) =>
  (data.errors as string[] | undefined)?.join('; ') ?? WHY[String(data.error)] ?? 'That did not work. Try again.'
