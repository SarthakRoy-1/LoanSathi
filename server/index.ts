import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createApp } from './app.ts'
import { boot } from './boot.ts'
import { publicUrl } from './config.ts'

const root = fileURLToPath(new URL('../dist', import.meta.url))
const port = Number(process.env.PORT ?? 3000)
// Local runs stay private; Docker sets HOST=0.0.0.0 so the mapped port works.
const host = process.env.HOST ?? '127.0.0.1'
// Where bank pages find Sathi. Behind a proxy, set this to the public https address; the proxy ends TLS and HOST stays 0.0.0.0.
let address: string
try {
  address = publicUrl(process.env.SATHI_PUBLIC_URL, port)
} catch (error) {
  console.error((error as Error).message)
  process.exit(1)
}

if (!existsSync(root)) {
  console.error('dist/ is missing. Run "npm run build" first.')
  process.exit(1)
}

const api = await boot(process.env, address, console.log)
createApp(root, api).listen(port, host, () => console.log(`Sathi is running at http://localhost:${port}; bank pages load ${address}/sathi.js`))
