// The script a bank's page loads: <script src="https://SATHI/sathi.js" data-token="PAGE_TOKEN" defer></script>.
// It takes Sathi's address from its own src, fetches the bank's pack with the token, and shows Sathi. If anything is
// missing or Sathi cannot be reached it shows nothing and writes one console line; the bank's page is never broken.
import { validatePack } from '../journey.ts'
import type { Pack, Settings } from '../journey.ts'
import { recall } from './page.ts'
import { openCloud } from './cloud.ts'
import { mountSathi } from './panel.ts'
import { sameOriginUrl, tokenSource } from './token.ts'

const script = document.currentScript as HTMLScriptElement | null
const warn = (why: string) => console.warn(`[Sathi] not shown: ${why}`)

async function start() {
  if (!script?.src) return warn('this script must be loaded with a <script src> tag')
  const token = script.dataset.token
  if (!token) return warn('the script tag has no data-token')
  if (document.getElementById('sathi-root')) return
  const wanted = script.dataset.tokenUrl
  const refreshUrl = sameOriginUrl(wanted, location.origin)
  if (wanted && !refreshUrl) warn('data-token-url must be on this same site; the token will not be refreshed')
  const source = tokenSource(token, refreshUrl)
  let data: { pack?: Pack; settings?: Settings }
  try {
    const packUrl = `${new URL(script.src).origin}/api/sathi/pack`
    const ask = async () => fetch(packUrl, { headers: { Authorization: `Bearer ${await source.get()}` } })
    let response = await ask()
    if (response.status === 401 && (await source.refresh())) response = await ask()
    if (!response.ok) return warn(`Sathi refused the token (${response.status}); it may be missing, expired or for another address`)
    data = await response.json()
  } catch {
    return warn("Sathi could not be reached, the token is missing or expired, or the page's security policy (script-src, connect-src) does not allow Sathi's address")
  }
  const { pack, settings } = data
  if (!pack?.site || !settings || validatePack(pack).length) return warn("the bank's pack has no usable site section")
  const cloud = settings.sarvam || settings.ai ? openCloud(new URL(script.src).origin, source) : null
  const sathi = mountSathi(pack, settings, cloud, script.dataset.name ? { name: script.dataset.name.trim().slice(0, 60), key: (script.dataset.user ?? script.dataset.name).slice(0, 120), voiceBase: `${new URL(script.src).origin}/voice/` } : null)
  const after = recall()
  if (after) sathi.resume(after)
}

const go = () => void start()
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go)
else go()
