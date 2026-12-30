export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n))

export function hit(items, px, py, ratio) {
  return items.toSorted((a, b) => b.z - a.z).find(i => {
    const dx = (px - i.x) * 1000, dy = (py - i.y) * 1000 * ratio
    const c = Math.cos(-i.r), s = Math.sin(-i.r)
    return Math.abs(dx * c - dy * s) <= i.w * i.s / 2 && Math.abs(dx * s + dy * c) <= i.h * i.s / 2
  })
}

export function place(items) {
  let best, far = -1
  for (const y of [0.4, 0.62, 0.8, 0.51, 0.71]) for (const x of [0.29, 0.71, 0.5]) {
    const d = Math.min(9, ...items.map(i => Math.hypot(i.x - x, (i.y - y) * 2.2)))
    if (d > far) [far, best] = [d, { x, y }]
  }
  return best
}

export function wrap(measure, text, max) {
  const lines = []
  let line = ''
  for (let word of text.trim().split(/\s+/)) {
    const joined = line ? line + ' ' + word : word
    if (measure(joined) <= max) { line = joined; continue }
    if (line) lines.push(line)
    while (measure(word) > max && word.length > 1) {
      let n = word.length - 1
      while (n > 1 && measure(word.slice(0, n)) > max) n--
      lines.push(word.slice(0, n))
      word = word.slice(n)
    }
    line = word
  }
  return line ? [...lines, line] : lines
}

export function fmtDate(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function dropSpecks(alpha, side) {
  const seen = new Uint8Array(alpha.length), patches = []
  for (let i = 0; i < alpha.length; i++) {
    if (!alpha[i] || seen[i]) continue
    const patch = [i]
    seen[i] = 1
    for (let k = 0; k < patch.length; k++) {
      const p = patch[k], x = p % side
      for (const q of [x > 0 ? p - 1 : -1, x < side - 1 ? p + 1 : -1, p - side, p + side]) {
        if (alpha[q] && !seen[q]) { seen[q] = 1; patch.push(q) }
      }
    }
    patches.push(patch)
  }
  const most = patches.reduce((n, p) => Math.max(n, p.length), 0)
  for (const patch of patches) if (patch.length < most / 20) for (const p of patch) alpha[p] = 0
}

export function crop(w, h, W, H, across, down) {
  const k = Math.max(W / w, H / h)
  return [(w - W / k) * across, (h - H / k) * down, W / k, H / k]
}
