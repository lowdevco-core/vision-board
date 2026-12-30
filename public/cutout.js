import { dropSpecks } from './layout.js'

const SIDE = 1024
const jobs = new Map()
let worker, next = 0
export const progress = { notify() {} }

function start() {
  worker = new Worker('./cutout-worker.js', { type: 'module' })
  worker.onmessage = ({ data }) => {
    if (data.progress) return progress.notify(data.progress)
    jobs.get(data.id)?.[data.error ? 'reject' : 'resolve'](data.error ? new Error(data.error) : data)
    jobs.delete(data.id)
  }
  worker.onerror = e => {
    for (const j of jobs.values()) j.reject(new Error(e.message || 'cut-out worker failed'))
    jobs.clear(); worker.terminate(); worker = undefined
  }
}

const canvas = (width, height) => Object.assign(document.createElement('canvas'), { width, height })

export async function cutout(photo) {
  const small = canvas(SIDE, SIDE), s = small.getContext('2d', { willReadFrequently: true })
  s.drawImage(photo, 0, 0, SIDE, SIDE)
  const img = s.getImageData(0, 0, SIDE, SIDE), id = next++
  if (!worker) start()
  const { mask } = await new Promise((resolve, reject) => {
    jobs.set(id, { resolve, reject })
    worker.postMessage({ id, pixels: img.data })
  })

  const alpha = mask.map(m => (m - 90) * 2.2)
  dropSpecks(alpha, SIDE)
  let l = SIDE, t = SIDE, r = 0, b = 0, area = 0, sure = 0
  for (let i = 0; i < mask.length; i++) {
    img.data[i * 4 + 3] = alpha[i]
    if (alpha[i] < 128) continue
    const x = i % SIDE, y = i / SIDE | 0
    area++; if (mask[i] > 230) sure++
    l = Math.min(l, x); r = Math.max(r, x + 1); t = Math.min(t, y); b = Math.max(b, y + 1)
  }
  if (area < SIDE * SIDE * 0.005 || sure < area * 0.4) return null

  s.putImageData(img, 0, 0)
  const kx = photo.width / SIDE, ky = photo.height / SIDE
  const out = canvas(Math.round((r - l) * kx), Math.round((b - t) * ky)), o = out.getContext('2d')
  o.drawImage(small, l, t, r - l, b - t, 0, 0, out.width, out.height)
  o.globalCompositeOperation = 'source-in'
  o.drawImage(photo, l * kx, t * ky, out.width, out.height, 0, 0, out.width, out.height)
  return out
}
