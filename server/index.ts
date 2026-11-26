import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createApp } from './app.ts'

const root = fileURLToPath(new URL('../dist', import.meta.url))
const port = Number(process.env.PORT ?? 3000)
// Local runs stay private; Docker sets HOST=0.0.0.0 so the mapped port works.
const host = process.env.HOST ?? '127.0.0.1'

if (!existsSync(root)) {
  console.error('dist/ is missing. Run "npm run build" first.')
  process.exit(1)
}

createApp(root).listen(port, host, () => console.log(`Sathi is running at http://localhost:${port}`))
