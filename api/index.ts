// The Vercel function: every /api/* request lands here (see vercel.json) and goes to the same handlers as the local server.
// Static files (the admin site, sathi.js) are served by Vercel itself from dist/.
import type { IncomingMessage, ServerResponse } from 'node:http'
import { requestHandler } from '../server/app.ts'
import type { Api } from '../server/app.ts'
import { boot } from '../server/boot.ts'
import { publicUrl } from '../server/config.ts'

// Vercel must not read the body first: the handlers read the raw stream themselves and cap its size.
export const config = { api: { bodyParser: false } }

let ready: Promise<ReturnType<typeof requestHandler>> | undefined
const start = () => (ready ??= (async () => {
  const api: Api = await boot(process.env, publicUrl(process.env.SATHI_PUBLIC_URL, 3000), console.log)
  return requestHandler('/nonexistent', api)
})().catch((error) => {
  // Try again on the next request (e.g. the database was briefly unreachable); never cache a failure.
  ready = undefined
  throw error
}))

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    await (await start())(req, res)
  } catch (error) {
    console.error('start error', (error as Error).message)
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end('Something went wrong')
    }
  }
}
