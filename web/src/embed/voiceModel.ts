// The only file that touches the voice model. Built on its own (dist/voice/voice-model.js) and loaded by Sathi only for a customer
// who set up voice recognition. Runs in the browser; no sound and no voiceprint leaves the device through here.
// Model: WeSpeaker ResNet34-LM (onnx-community/wespeaker-voxceleb-resnet34-LM), CC BY 4.0.
import { AutoModel, AutoProcessor, env } from '@huggingface/transformers'

let ready: Promise<(speech: Float32Array) => Promise<Float32Array>> | null = null

/** `base` is Sathi's own address followed by /voice/. Everything is fetched from there, never from a third party. */
export function load(base: string) {
  ready ??= (async () => {
    env.allowRemoteModels = false
    env.allowLocalModels = true
    env.localModelPath = `${base}models/`
    const wasm = env.backends.onnx.wasm!
    wasm.wasmPaths = `${base}ort/`
    wasm.numThreads = 1
    const [processor, model] = await Promise.all([AutoProcessor.from_pretrained('wespeaker', {}), AutoModel.from_pretrained('wespeaker', { dtype: 'q8', device: 'wasm' })])
    return async (speech: Float32Array) => {
      const out = await model(await processor(speech))
      return Float32Array.from(out.last_hidden_state.data as Float32Array)
    }
  })()
  ready.catch(() => (ready = null))
  return ready
}
