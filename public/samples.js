const year = new Date().getFullYear() + 1

const paint = (w, h, run) => {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d')
  run(x, w, h)
  return c
}

function fade(x, w, top, bottom, from, to) {
  const g = x.createLinearGradient(0, top, 0, bottom)
  g.addColorStop(0, from); g.addColorStop(1, to)
  x.fillStyle = g
  x.fillRect(0, top, w, bottom - top)
}

function shape(x, colour, points) {
  x.fillStyle = colour
  x.beginPath()
  points.forEach(p => x.lineTo(...p))
  x.fill()
}

function ridge(x, w, h, y, height, shift, colour) {
  const points = [[0, h]]
  for (let i = 0; i <= w; i += 8) points.push([i, y - height * (0.5 + 0.32 * Math.sin(i / 97 + shift) + 0.18 * Math.sin(i / 41 + shift * 2.3))])
  shape(x, colour, [...points, [w, h]])
}

const disc = (x, colour, cx, cy, r) => { x.fillStyle = colour; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill() }

export const fuji = () => paint(800, 900, (x, w, h) => {
  fade(x, w, 0, 640, '#f0655a', '#ffd7b0')
  disc(x, '#fff4df', 540, 250, 84)
  x.fillStyle = '#3e4c86'
  x.beginPath(); x.moveTo(-60, 650); x.quadraticCurveTo(240, 560, 330, 270); x.lineTo(470, 270); x.quadraticCurveTo(560, 560, 860, 650); x.fill()
  shape(x, '#ffffff', [[330, 270], [470, 270], [512, 392], [462, 362], [428, 420], [396, 368], [352, 414], [330, 366], [288, 394]])
  ridge(x, w, h, 690, 90, 1, '#273262')
  fade(x, w, 700, h, '#f49a86', '#8e5c8d')
  x.fillStyle = '#ffffff40'
  for (let i = 0; i < 9; i++) x.fillRect(420 - i * 20 + (i % 2) * 50, 724 + i * 18, 170 + i * 12, 5)
})

export const road = () => paint(1000, 540, x => {
  const w = 1000, h = 700
  x.translate(0, h - 860)
  fade(x, w, 150, 330, '#5cb8f0', '#e2f5ff')
  disc(x, '#ffe58a', 800, 236, 36)
  ridge(x, w, h, 330, 130, 0.4, '#7fa7c9')
  ridge(x, w, h, 360, 90, 2.1, '#4d9168')
  x.fillStyle = '#6fb96a'; x.fillRect(0, 340, w, h)
  shape(x, '#46506a', [[478, 340], [522, 340], [850, h], [150, h]])
  shape(x, '#ffc233', [[498, 350], [502, 350], [506, 400], [494, 400]])
  shape(x, '#ffc233', [[493, 440], [507, 440], [513, 520], [487, 520]])
  shape(x, '#ffc233', [[484, 575], [516, 575], [526, h], [474, h]])
})

export const lake = () => paint(900, 900, (x, w, h) => {
  fade(x, w, 0, 520, '#8fd3f7', '#fdf3df')
  ridge(x, w, h, 470, 330, 0.2, '#8aa6c6')
  ridge(x, w, h, 520, 220, 2.6, '#54779e')
  ridge(x, w, h, 560, 110, 4.4, '#2f5a4c')
  fade(x, w, 550, h, '#5fb4c9', '#1d6680')
  x.fillStyle = '#ffffff38'
  for (let i = 0; i < 10; i++) x.fillRect(120 + (i * 173) % 520, 590 + i * 20, 200, 5)
  shape(x, '#26463c', [[0, 780], [300, 800], [470, h], [0, h]])
  shape(x, '#ff8a3d', [[90, 800], [180, 660], [275, 812]])
  shape(x, '#c95a1c', [[180, 660], [275, 812], [214, 808]])
})

export const balloon = () => paint(640, 860, (x, w) => {
  x.strokeStyle = '#6b4a2f'; x.lineWidth = 7
  for (const [a, b] of [[238, 276], [300, 306], [340, 334], [402, 364]]) { x.beginPath(); x.moveTo(a, 590); x.lineTo(b, 745); x.stroke() }
  x.save()
  x.beginPath(); x.moveTo(228, 610); x.bezierCurveTo(-110, 330, 60, 20, 320, 20); x.bezierCurveTo(580, 20, 750, 330, 412, 610); x.closePath(); x.clip()
  x.fillStyle = '#e4523b'; x.fillRect(0, 0, w, 620)
  for (const [r, colour] of [[208, '#ffc233'], [134, '#fff6e2'], [64, '#2f7fd1']]) { x.fillStyle = colour; x.beginPath(); x.ellipse(320, 300, r, 330, 0, 0, 7); x.fill() }
  const light = x.createRadialGradient(210, 160, 20, 320, 300, 420)
  light.addColorStop(0, '#ffffff66'); light.addColorStop(0.45, '#ffffff00'); light.addColorStop(1, '#16213a70')
  x.fillStyle = light; x.fillRect(0, 0, w, 620)
  x.restore()
  x.fillStyle = '#16213a'; x.beginPath(); x.roundRect(224, 596, 192, 24, 10); x.fill()
  x.fillStyle = '#a8703c'; x.beginPath(); x.roundRect(262, 742, 116, 98, 14); x.fill()
  x.fillStyle = '#7d4f27'; x.beginPath(); x.roundRect(254, 736, 132, 22, 10); x.fill()
})

export const SHOW = {
  pass: { kind: 'pass', text: 'Japan', date: `${year}-04-12`, seed: 3, photo: fuji },
  bib: { kind: 'bib', text: 'First marathon', date: `${year}-10-03`, seed: 1, photo: road },
  print: { kind: 'print', text: 'Camp by the lake', date: `${year}-07-18`, seed: 2, photo: lake },
  cutout: { kind: 'cutout', text: 'Fly in a balloon', date: '', seed: 4, photo: balloon, cut: balloon },
  note: { kind: 'note', text: 'Read 24 books', date: '', seed: 0 },
  home: { kind: 'note', text: 'Save for our first home', date: `${year}-12-01`, seed: 1 },
}
