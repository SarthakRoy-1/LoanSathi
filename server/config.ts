// Sathi's own settings from the environment: the public address, and which keys are set.
import { cleanOrigin } from './tenants.ts'

/** The address bank pages load sathi.js from: https, or plain http on this machine. Throws a clear message if it is not. */
export function publicUrl(value: string | undefined, port: number): string {
  if (!value?.trim()) return `http://localhost:${port}`
  const clean = cleanOrigin(value.trim())
  if (!clean) throw new Error(`SATHI_PUBLIC_URL must be a bare web address such as https://sathi.example (http only for localhost), not "${value}".`)
  return clean
}

/** What the admin site may know about the keys: set or not, never the value. */
export const keyStatus = (env: Record<string, string | undefined>, url: string) =>
  ({ sarvam: Boolean(env.SARVAM_API_KEY), openrouter: Boolean(env.OPENROUTER_API_KEY), publicUrl: url })

/** Most keyed calls one bank may make per minute, per server instance (SATHI_BANK_PER_MIN). Default 600; a bad value gives the default. */
export function bankPerMinute(value: string | undefined): number {
  const n = Number(value?.trim())
  return value?.trim() && Number.isInteger(n) && n >= 1 ? n : 600
}

/** Most keyed calls (speech to text, text to speech, understanding) one bank may use per UTC day. Default 1000; a bad value gives the default. */
export function dailyCap(value: string | undefined): number {
  const text = value?.trim()
  const n = Number(text)
  return text && Number.isInteger(n) && n >= 0 ? n : 1000
}
