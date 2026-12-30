import { crop, wrap, fmtDate } from './layout.js'

const SS = 1.6
const HAND = 'Caveat, cursive', COND = '"Barlow Condensed", sans-serif'
const INK = '#16213a', MARIGOLD = '#ffb627', CORAL = '#e4523b'

const mk = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) })

let rnd
const reseed = a => { rnd = () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32 } }

function noise(x, W, H, cw, ch, alpha, mode = 'overlay') {
  const c = mk(Math.max(2, W / cw), Math.max(2, H / ch)), n = c.getContext('2d')
  const d = n.createImageData(c.width, c.height)
  for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = rnd() * 255; d.data[i + 3] = 255 }
  n.putImageData(d, 0, 0)
  x.save(); x.globalAlpha = alpha; x.globalCompositeOperation = mode; x.drawImage(c, 0, 0, W, H); x.restore()
}

function sheen(x, W, H, stops) {
  const g = x.createLinearGradient(0, 0, W, H)
  stops.forEach(([at, colour]) => g.addColorStop(at, colour))
  x.fillStyle = g
  x.fillRect(0, 0, W, H)
}

const PAINT = {
  cork(x, W, H) {
    x.fillStyle = '#c4935c'; x.fillRect(0, 0, W, H)
    noise(x, W, H, 240, 240, 0.12); noise(x, W, H, 9, 9, 0.2)
    const tones = ['#8a5a2d', '#a8723c', '#dcb27c', '#e8c594', '#6e4522', '#cf9f66']
    for (let i = W * H / 330; i > 0; i--) {
      const r = 2 + rnd() ** 3 * 11, cx = rnd() * W, cy = rnd() * H, turn = rnd() * 6.3
      x.globalAlpha = 0.25 + rnd() * 0.45
      x.fillStyle = tones[rnd() * tones.length | 0]
      x.beginPath()
      for (let k = 0; k < 6; k++) { const a = turn + k * 1.05, q = r * (0.6 + rnd() * 0.6); x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.8) }
      x.fill()
    }
    x.globalAlpha = 1
    noise(x, W, H, 2, 2, 0.22)
  },
  steel(x, W, H) {
    sheen(x, W, H, [[0, '#a9b0b7'], [0.22, '#dfe3e6'], [0.4, '#b4bbc1'], [0.62, '#e6e9eb'], [0.8, '#aeb5bb'], [1, '#c9ced2']])
    noise(x, W, H, 700, 1, 0.3); noise(x, W, H, 260, 2, 0.28); noise(x, W, H, 90, 1, 0.14)
  },
  locker(x, W, H) {
    x.fillStyle = '#27628a'; x.fillRect(0, 0, W, H)
    noise(x, W, H, 3, 3, 0.07); noise(x, W, H, 340, 340, 0.2)
    if (H > 1000) for (const top of [H * 0.045, H * 0.885]) for (let i = 0; i < 4; i++) {
      const y = top + i * 62, w = W * 0.5, l = (W - w) / 2
      const g = x.createLinearGradient(0, y, 0, y + 30)
      g.addColorStop(0, '#0d2b40'); g.addColorStop(0.55, '#1a4a6b'); g.addColorStop(1, '#6fa6c8')
      x.fillStyle = g; x.beginPath(); x.roundRect(l, y, w, 28, 14); x.fill()
    }
    x.lineWidth = 5
    if (H > 1000) for (const [o, c] of [[0, '#123c58'], [6, '#6ea4c6']]) { x.strokeStyle = c; x.beginPath(); x.roundRect(46 + o, 46 + o, W - 92, H - 92, 34); x.stroke() }
    sheen(x, W, H, [[0, '#fff0'], [0.2, '#ffffff2e'], [0.3, '#fff0'], [0.62, '#fff0'], [0.72, '#ffffff1f'], [0.86, '#fff0'], [1, '#0002']])
  },
  felt(x, W, H) {
    x.fillStyle = '#6b2f45'; x.fillRect(0, 0, W, H)
    noise(x, W, H, 160, 160, 0.12); noise(x, W, H, 5, 5, 0.28)
    x.lineWidth = 1.6
    for (let i = W * H / 110; i > 0; i--) {
      const cx = rnd() * W, cy = rnd() * H, a = rnd() * 6.3, l = 8 + rnd() * 22
      x.strokeStyle = rnd() < 0.5 ? '#ffd9e414' : '#1c051024'
      x.beginPath(); x.moveTo(cx, cy)
      x.quadraticCurveTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l, cx + Math.cos(a + 0.9) * l * 1.4, cy + Math.sin(a + 0.9) * l * 1.4)
      x.stroke()
    }
    noise(x, W, H, 2, 2, 0.16)
  },
}

export function texture(kind, W, H) {
  reseed(7)
  const c = mk(W, H), x = c.getContext('2d')
  PAINT[kind](x, W, H)
  return c
}

function box(w, h, paint) {
  const c = mk(w * SS, h * SS), x = c.getContext('2d')
  x.scale(SS, SS)
  paint(x)
  return { c, w, h, pin: [w / 2, 20] }
}

function cover(x, img, X, Y, W, H, from = 0.35) {
  x.drawImage(img, ...crop(img.width, img.height, W, H, 0.5, from), X, Y, W, H)
}

function line(x, text, X, Y, max, size, face) {
  const min = size * 0.55
  x.font = `700 ${size}px ${face}`
  while (x.measureText(text).width > max && size > min) x.font = `700 ${--size}px ${face}`
  while (x.measureText(text).width > max && text.length > 1) text = text.slice(0, -2).trimEnd() + '…'
  x.fillText(text, X, Y)
}

export const NOTES = [
  ['#ffe27a', '#ffd03f', 'Yellow'], ['#bfe8ff', '#8fd3f7', 'Blue'], ['#ffc4d3', '#ff9fb8', 'Pink'], ['#cdf0b4', '#a9df86', 'Green'],
  ['#ffd3a6', '#ffb673', 'Orange'], ['#e0d0ff', '#c5abf7', 'Purple'], ['#ffffff', '#eef0f4', 'White'],
]
export const paperOf = g => g.paper ?? g.seed % 4

const STYLE = {
  note: g => box(330, 330, x => {
    const [a, b] = NOTES[paperOf(g)], bg = x.createLinearGradient(0, 0, 90, 330)
    bg.addColorStop(0, b); bg.addColorStop(0.22, a); bg.addColorStop(1, b)
    x.fillStyle = bg
    x.beginPath(); x.moveTo(0, 0); x.lineTo(330, 0); x.lineTo(330, 292); x.quadraticCurveTo(320, 324, 286, 330); x.lineTo(0, 330); x.fill()
    const curl = x.createLinearGradient(330, 330, 285, 285)
    curl.addColorStop(0, '#ffffffa0'); curl.addColorStop(1, '#fff0')
    x.fillStyle = curl
    x.beginPath(); x.moveTo(330, 270); x.lineTo(330, 292); x.quadraticCurveTo(320, 324, 286, 330); x.lineTo(262, 330); x.fill()

    x.fillStyle = INK; x.textAlign = 'center'; x.textBaseline = 'middle'
    const room = g.date ? 205 : 245
    const width = t => x.measureText(t).width, words = g.text.split(/\s+/)
    let size = 84, lines
    do {
      size -= 3; x.font = `700 ${size}px ${HAND}`; lines = wrap(width, g.text, 284)
    } while (size > 24 && (lines.length * size * 0.88 > room || size > 36 && words.some(w => width(w) > 284)))
    lines.forEach((t, i) => x.fillText(t, 165, 48 + room / 2 + (i - (lines.length - 1) / 2) * size * 0.88))
    x.globalAlpha = 0.75
    if (g.date) line(x, 'by ' + fmtDate(g.date), 165, 290, 260, 36, HAND)
  }),

  print: (g, photo) => box(360, 436, x => {
    x.fillStyle = '#fbfbf8'; x.fillRect(0, 0, 360, 436)
    cover(x, photo, 20, 20, 320, 322)
    x.strokeStyle = '#0000001f'; x.strokeRect(20, 20, 320, 322)
    x.fillStyle = INK; x.textAlign = 'center'
    line(x, g.text, 180, g.date ? 382 : 402, 316, 46, HAND)
    x.globalAlpha = 0.65
    line(x, fmtDate(g.date), 180, 420, 316, 30, HAND)
  }),

  pass: (g, photo) => box(580, 262, x => {
    x.fillStyle = '#f5f8fb'; x.beginPath(); x.roundRect(0, 0, 580, 262, 16); x.fill()
    x.save(); x.clip()
    x.fillStyle = CORAL; x.fillRect(0, 0, 46, 262)
    cover(x, photo, 404, 0, 176, 262)
    x.restore()
    x.save(); x.translate(31, 131); x.rotate(-Math.PI / 2); x.fillStyle = '#fff'; x.textAlign = 'center'
    x.letterSpacing = '3px'; line(x, 'BOARDING PASS', 0, 0, 230, 23, COND); x.restore()

    const field = (label, value, X, Y, max, size) => {
      x.fillStyle = '#6a7890'; line(x, label, X, Y, max, 16, COND)
      x.fillStyle = INK; line(x, value, X, Y + size * 0.92, max, size, COND)
    }
    field('FROM', 'TODAY', 68, 34, 100, 30)
    field('TO', (g.text || 'Somewhere new').toUpperCase(), 68, 98, 314, 54)
    field('DATE', fmtDate(g.date).toUpperCase() || 'OPEN', 68, 184, 130, 30)
    field('SEAT', `${g.seed % 30 + 1}A`, 214, 184, 50, 30)
    field('CLASS', 'FIRST', 282, 184, 90, 30)
    reseed(g.seed); x.fillStyle = INK
    for (let X = 68; X < 382;) { const w = 1.5 + rnd() * 5; x.fillRect(X, 226, w, 22); X += w + 1.5 + rnd() * 4 }
    x.globalCompositeOperation = 'destination-out'
    for (let Y = 20; Y < 246; Y += 13) { x.beginPath(); x.arc(404, Y, 2.6, 0, 7); x.fill() }
    for (const Y of [0, 262]) { x.beginPath(); x.arc(404, Y, 13, 0, 7); x.fill() }
  }),

  bib: (g, photo) => box(430, 360, x => {
    x.fillStyle = '#fdfdfb'; x.beginPath(); x.roundRect(0, 0, 430, 360, 8); x.fill()
    x.save(); x.clip()
    cover(x, photo, 0, 236, 430, 124, 0.12)
    x.fillStyle = MARIGOLD; x.fillRect(0, 0, 430, 92)
    x.restore()
    x.fillStyle = INK; x.textAlign = 'center'
    line(x, (g.text || 'Race day').toUpperCase(), 215, 80, 380, 46, COND)
    const [, m, d] = g.date.split('-')
    line(x, g.date ? d + m : '001', 215, 200, 400, 130, COND)
    x.fillStyle = CORAL; line(x, fmtDate(g.date).toUpperCase(), 215, 227, 300, 23, COND)
    x.globalCompositeOperation = 'destination-out'
    for (const X of [20, 410]) for (const Y of [20, 340]) { x.beginPath(); x.arc(X, Y, 7, 0, 7); x.fill() }
  }),

  cutout: (g, photo, cut) => {
    if (!cut) return STYLE.print(g, photo)
    const k = Math.min(400 / cut.width, 480 / cut.height), w = cut.width * k, h = cut.height * k, edge = 11
    const W = Math.max(w + edge * 2, g.text ? 260 : 0), H = h + edge * 2 + (g.text ? 48 : 0), L = (W - w) / 2
    const white = mk(w * SS, h * SS), n = white.getContext('2d')
    n.drawImage(cut, 0, 0, white.width, white.height)
    n.globalCompositeOperation = 'source-in'; n.fillStyle = '#fff'; n.fillRect(0, 0, white.width, white.height)
    const out = box(W, H, x => {
      for (let a = 0; a < 6.28; a += 0.2) x.drawImage(white, L + Math.cos(a) * edge, edge + Math.sin(a) * edge, w, h)
      x.drawImage(white, L, edge, w, h)
      x.drawImage(cut, L, edge, w, h)
      if (!g.text) return
      const y = H - (g.date ? 92 : 66)
      x.fillStyle = '#fff'; x.beginPath(); x.roundRect(W / 2 - 130, y, 260, H - y, 12); x.fill()
      x.fillStyle = INK; x.beginPath(); x.roundRect(W / 2 - 122, y + 8, 244, 50, 7); x.fill()
      x.textAlign = 'center'; x.fillStyle = MARIGOLD
      line(x, g.text.toUpperCase(), W / 2, y + 45, 226, 38, COND)
      x.fillStyle = INK; line(x, fmtDate(g.date).toUpperCase(), W / 2, y + 82, 226, 23, COND)
    })
    const { width, data } = out.c.getContext('2d').getImageData(0, 0, out.c.width, out.c.height)
    const y = Math.floor(data.findIndex((v, i) => i % 4 === 3 && v > 200) / 4 / width) + 4, xs = []
    for (let i = 0; i < width; i++) if (data[(y * width + i) * 4 + 3] > 200) xs.push(i)
    out.pin = [xs[xs.length >> 1] / SS, y / SS + 6]
    return out
  },
}

export const sprite = (g, photo, cut) => STYLE[g.kind](g, photo, cut)

const CAPS = ['#e4523b', '#2f7fd1', '#f2a516', '#2f9e6b', '#f4f4f0']

function fastener(x, board, seed) {
  const metal = board === 'steel' || board === 'locker', r = metal ? 23 : 15
  const g = x.createRadialGradient(-r * 0.4, -r * 0.45, 1, 0, 0, r * 1.1)
  g.addColorStop(0, '#fff'); g.addColorStop(0.3, CAPS[seed % CAPS.length]); g.addColorStop(1, '#00000090')
  x.fillStyle = CAPS[seed % CAPS.length]; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill()
  x.shadowColor = '#0000'
  x.globalAlpha = metal ? 0.45 : 0.75; x.fillStyle = g; x.fill()
  if (metal) { x.globalAlpha = 0.35; x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(0, 0, r * 0.7, 0, 7); x.stroke() }
}

export function compose(x, W, H, tex, { board, focus, dim }, items, selected) {
  const k = W / 1000, own = board === 'custom', at = own ? focus : 0.5
  x.drawImage(tex, ...crop(tex.width, tex.height, W, H, at, at), 0, 0, W, H)
  if (own) { x.fillStyle = `rgba(10,16,30,${dim})`; x.fillRect(0, 0, W, H) }
  const shadow = (blur, dx, dy, colour) => { x.shadowColor = colour; x.shadowBlur = blur * k; x.shadowOffsetX = dx * k; x.shadowOffsetY = dy * k }
  for (const g of items.toSorted((a, b) => a.z - b.z)) {
    const { c, w, h, pin } = g.art
    x.save()
    x.translate(g.x * W, g.y * H); x.rotate(g.r); x.scale(k, k)
    shadow(22, 7, 14, '#0000007a')
    x.drawImage(c, -w * g.s / 2, -h * g.s / 2, w * g.s, h * g.s)
    if (g.id === selected) {
      x.shadowColor = '#0000'; x.strokeStyle = MARIGOLD; x.lineWidth = 6; x.setLineDash([18, 12])
      x.strokeRect(-w * g.s / 2 - 10, -h * g.s / 2 - 10, w * g.s + 20, h * g.s + 20)
    }
    x.translate((pin[0] - w / 2) * g.s, (pin[1] - h / 2) * g.s)
    shadow(9, 5, 9, '#00000080')
    fastener(x, board, g.seed)
    x.restore()
  }
}
