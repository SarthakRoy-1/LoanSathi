import { defineConfig } from 'vitest/config'

export default defineConfig({
  root: 'web',
  build: { outDir: '../dist', emptyOutDir: true },
  server: { port: 3000, strictPort: true },
  test: { root: '.' },
})
