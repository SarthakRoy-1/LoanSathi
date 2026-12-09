import { copyFileSync, mkdirSync } from 'node:fs'
import { defineConfig } from 'vitest/config'

// The voice model's engine, served by Sathi itself so nothing is fetched from a third party.
const voiceEngine = {
  name: 'voice-engine',
  closeBundle() {
    mkdirSync('dist/voice/ort', { recursive: true })
    for (const file of ['ort-wasm-simd-threaded.asyncify.mjs', 'ort-wasm-simd-threaded.asyncify.wasm']) copyFileSync(`node_modules/onnxruntime-web/dist/${file}`, `dist/voice/ort/${file}`)
  },
}

// "vite build" makes the admin site; "vite build --mode embed" adds dist/sathi.js, the one file a bank's page loads;
// "vite build --mode voice" adds dist/voice/voice-model.js, loaded only by customers who set up voice recognition.
export default defineConfig(({ mode }) => ({
  root: 'web',
  plugins: mode === 'voice' ? [voiceEngine] : [],
  // preserveSymlinks: in OneDrive, file placeholders look like links and can stop the build finding files that are there.
  // The extra condition makes the voice runtime fetch its 27 MB engine from voice/ort/ instead of packing it inside the script.
  resolve: { preserveSymlinks: true, ...(mode === 'voice' ? { conditions: ['onnxruntime-web-use-extern-wasm', 'browser', 'module', 'import', 'default'] } : {}) },
  build: mode === 'voice'
    ? { outDir: '../dist/voice', emptyOutDir: false, copyPublicDir: false, lib: { entry: 'src/embed/voiceModel.ts', formats: ['es'], fileName: () => 'voice-model.js' } }
    : mode === 'embed'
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
