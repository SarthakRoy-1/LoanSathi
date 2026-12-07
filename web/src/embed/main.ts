// The script a bank's page loads: <script src="https://SATHI/sathi.js" data-token="PAGE_TOKEN" defer></script>.
// It takes Sathi's address from its own src, fetches the bank's pack with the token, and shows Sathi. If anything is
// missing or Sathi cannot be reached it shows nothing and writes one console line; the bank's page is never broken.
import { validatePack } from '../journey.ts'
import type { Pack, Settings } from '../journey.ts'
import { recall } from './page.ts'
import { openCloud } from './cloud.ts'
import { mountSathi } from './panel.ts'

const script = document.currentScript as HTMLScriptElement | null
const warn = (why: string) => console.warn(`[Sathi] not shown: ${why}`)

async function start() {
  if (!script?.src) return warn('this script must be loaded with a <script src> tag')
  const token = script.dataset.token
  if (!token) return warn('the script tag has no data-token')
  if (document.getElementById('sathi-root')) return
  let data: { pack?: Pack; settings?: Settings }
  try {
    const response = await fetch(`${new URL(script.src).origin}/api/sathi/pack`, { headers: { Authorization: `Bearer ${token}` } })
    if (!response.ok) return warn(`Sathi refused the token (${response.status}); it may be missing, expired or for another address`)
    data = await response.json()
  } catch {
    return warn("Sathi could not be reached, the token is missing or expired, or the page's security policy (script-src, connect-src) does not allow Sathi's address")
  }
  const { pack, settings } = data
  if (!pack?.site || !settings || validatePack(pack).length) return warn("the bank's pack has no usable site section")
  const cloud = settings.sarvam || settings.ai ? openCloud(new URL(script.src).origin, token) : null
  const sathi = mountSathi(pack, settings, cloud)
  const after = recall()
  if (after) sathi.resume(after)
}

const go = () => void start()
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go)
else go()
