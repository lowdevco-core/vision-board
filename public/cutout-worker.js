import * as ort from './cutout/ort.wasm.bundle.min.mjs'

const MODEL = new URL('./cutout/isnet.onnx', import.meta.url).href
export const MODEL_BYTES = 46360717
const SIDE = 1024

ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1

async function load() {
  const cache = await caches.open('cutout-1').catch(() => null)
  let res = await cache?.match(MODEL)
  if (!res) {
    res = await fetch(MODEL)
    if (!res.ok) throw new Error(`model: ${res.status}`)
    const parts = []
    let got = 0
    for (const reader = res.body.getReader(); ;) {
      const { done, value } = await reader.read()
      if (done) break
      parts.push(value)
      postMessage({ progress: (got += value.length) / MODEL_BYTES })
    }
    if (got !== MODEL_BYTES) throw new Error(`model: got ${got} bytes`)
    res = new Response(new Blob(parts))
    await cache?.put(MODEL, res.clone()).catch(() => {})
  }
  return ort.InferenceSession.create(await res.arrayBuffer(), { executionProviders: ['wasm'] })
}

let session

self.onmessage = async ({ data: { id, pixels } }) => {
  try {
    const net = await (session ??= load())
    const n = SIDE * SIDE, input = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) input[i + c * n] = pixels[i * 4 + c] / 255 - 0.5
    const out = await net.run({ [net.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, SIDE, SIDE]) }, [net.outputNames[0]])
    const raw = out[net.outputNames[0]].data
    let lo = Infinity, hi = -Infinity
    for (const v of raw) { if (v < lo) lo = v; if (v > hi) hi = v }
    const mask = new Uint8ClampedArray(n)
    for (let i = 0; i < n; i++) mask[i] = (raw[i] - lo) / (hi - lo + 1e-6) * 255
    postMessage({ id, mask }, [mask.buffer])
  } catch (e) {
    session = undefined
    postMessage({ id, error: String(e?.message ?? e) })
  }
}
