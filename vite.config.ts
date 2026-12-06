import { defineConfig } from 'vitest/config'

// "vite build" makes the admin site; "vite build --mode embed" adds dist/sathi.js, the one file a bank's page loads.
export default defineConfig(({ mode }) => ({
  root: 'web',
  build: mode === 'embed'
    ? {
        outDir: '../dist',
        emptyOutDir: false,
        copyPublicDir: false,
        // A plain script tag on another site cannot load modules, so this is one self-contained classic script with a fixed name.
        lib: { entry: 'src/embed/main.ts', name: 'Sathi', formats: ['iife'], fileName: () => 'sathi.js' },
      }
    : { outDir: '../dist', emptyOutDir: true },
  server: { port: 3000, strictPort: true },
  test: { root: '.' },
}))
