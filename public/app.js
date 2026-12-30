import { clamp, hit, place } from './layout.js'
import { texture, sprite, compose } from './draw.js'
import { cutout, progress } from './cutout.js'

const MAX = 12
const $ = id => document.getElementById(id)
const view = $('view'), phone = $('phone')

let state = { board: 'cork', phone: '', sample: true, goals: [] }
const live = new Map()
let tex, selected, saveTimer, toastTimer, frame

const newGoal = more => {
  const { x, y } = place(state.goals)
  return { id: crypto.randomUUID(), kind: 'note', text: '', date: '', x, y, s: state.goals.length < 4 ? 1.15 : 0.85, r: (Math.random() - 0.5) * 0.16, z: top() + 1, seed: Math.random() * 1e6 | 0, photo: null, cut: null, ...more }
}
const top = () => Math.max(0, ...state.goals.map(g => g.z))
const find = id => state.goals.find(g => g.id === id)

function toast(text) {
  $('toast').textContent = text
  $('toast').hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { $('toast').hidden = true }, 6000)
}

const db = new Promise((ok, no) => {
  const r = indexedDB.open('vision-board', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('kv')
  r.onsuccess = () => ok(r.result)
  r.onerror = () => no(r.error)
})
const kv = async (mode, run) => {
  const store = (await db).transaction('kv', mode).objectStore('kv')
  return new Promise((ok, no) => { const r = run(store); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
}
function save() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => kv('readwrite', s => s.put(state, 'board')).catch(e => {
    console.warn('save:', e)
    toast('This browser can’t keep your board. Download it before you leave.')
  }), 300)
}

const size = () => phone.value.split('x').map(Number)

function items() {
  return state.goals.map(g => {
    const l = live.get(g.id), key = [g.kind, g.text, g.date, !!l.cut].join('|')
    if (l.key !== key) { l.key = key; l.art = sprite(g, l.photo, l.cut); thumb(g.id, l.art) }
    return { ...g, art: l.art, w: l.art.w, h: l.art.h }
  })
}

function draw() {
  frame = 0
  const dpr = Math.min(devicePixelRatio, 3), W = Math.round(view.clientWidth * dpr), H = Math.round(view.clientHeight * dpr)
  if (view.width !== W || view.height !== H) { view.width = W; view.height = H }
  compose(view.getContext('2d'), W, H, tex, state.board, items(), selected)
  $('tools').hidden = !selected
  $('hint').hidden = !!selected
}
const render = () => { frame ||= requestAnimationFrame(draw) }
const change = () => { render(); save() }

function thumb(id, art) {
  const c = $(id).querySelector('canvas'), k = Math.min(c.width / art.w, c.height / art.h), w = art.w * k, h = art.h * k
  c.getContext('2d').clearRect(0, 0, c.width, c.height)
  c.getContext('2d').drawImage(art.c, (c.width - w) / 2, (c.height - h) / 2, w, h)
}

function setBoard(kind) {
  state.board = kind
  tex = texture(kind, 1440, 3240)
}

function setPhone() {
  const [w, h] = size()
  $('phoneFrame').style.setProperty('--ratio', w / h)
}

const toCanvas = (img, max) => {
  const k = Math.min(1, max / Math.max(img.width, img.height))
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) })
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  return c
}
const toBlob = (c, type, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Could not make the image')), type, q))

function status(id, text) {
  const p = $(id)?.querySelector('.status')
  if (p) p.textContent = text
}

function addRow(g) {
  const li = $('row').content.cloneNode(true).firstElementChild
  const [text, date] = li.querySelectorAll('.fields input'), styles = li.querySelector('.styles')
  li.id = g.id
  text.value = g.text
  date.value = g.date
  text.oninput = () => { g.text = text.value; state.sample = false; change() }
  date.oninput = () => { g.date = date.value; state.sample = false; change() }
  li.onfocusin = li.onclick = () => select(g.id)
  li.querySelector('.remove').onclick = e => {
    e.stopPropagation()
    if (!state.sample && !confirm(`Remove ${g.text ? `“${g.text}”` : 'this goal'}?`)) return
    removeGoal(g.id)
    change()
  }
  if (g.photo) for (const r of styles.querySelectorAll('input')) {
    r.name = 'style-' + g.id
    r.checked = r.value === g.kind
    r.onchange = () => { g.kind = r.value; if (g.kind === 'cutout') cut(g); else status(g.id, ''); keepIn(g); change() }
  } else styles.remove()
  $('goals').append(li)
}

function addGoal(g, art = {}) {
  if (state.sample) { state.goals.map(s => s.id).forEach(removeGoal); state.sample = false; Object.assign(g, place([])) }
  state.goals.push(g)
  live.set(g.id, art)
  addRow(g)
  select(g.id)
  change()
}

function removeGoal(id) {
  state.goals = state.goals.filter(g => g.id !== id)
  live.delete(id)
  $(id).remove()
  if (selected === id) selected = undefined
}

function keepIn(g) {
  const half = Math.min(0.5, items().find(i => i.id === g.id).w * g.s / 2000)
  g.x = clamp(g.x, half, 1 - half)
}

function select(id) {
  if (id && !find(id)) return
  if (id && id !== selected) find(id).z = top() + 1
  selected = id
  change()
}

const room = () => state.sample || state.goals.length < MAX || toast(`A board holds ${MAX} goals. Remove one to add another.`)

async function addPhotos(files) {
  for (const file of files) {
    if (!room()) return
    try {
      const photo = toCanvas(await createImageBitmap(file), 1600)
      const g = newGoal({ kind: 'cutout', photo: await toBlob(photo, 'image/jpeg', 0.9) })
      addGoal(g, { photo })
      cut(g)
    } catch (e) {
      console.warn('photo:', e)
      toast(`Couldn’t open ${file.name}. Save it as a JPG and try again.`)
    }
  }
}

const cutting = new Set()
async function cut(g) {
  if (g.cut) return
  status(g.id, 'Finding the subject…')
  if (cutting.has(g.id)) return
  cutting.add(g.id)
  let problem = ''
  try {
    const c = await cutout(live.get(g.id).photo)
    if (c) {
      g.cut = await toBlob(c, 'image/png')
      if (live.has(g.id)) live.get(g.id).cut = c
    } else problem = 'No clear subject in this photo, so it’s shown as a print.'
  } catch (e) {
    console.warn('cut-out:', e)
    problem = 'The cut-out didn’t work, so this is shown as a print. Choose Cut-out to try again.'
  }
  cutting.delete(g.id)
  if (!find(g.id)) return
  if (problem && g.kind === 'cutout') { g.kind = 'print'; $(g.id).querySelector('[value=print]').checked = true }
  status(g.id, problem)
  change()
}
progress.notify = part => cutting.forEach(id => status(id, part < 1 ? `Getting the cut-out tool, first time only: ${Math.round(part * 100)}%` : 'Finding the subject…'))

await Promise.all(['700 40px Caveat', '700 40px "Barlow Condensed"'].map(f => document.fonts.load(f)))
const saved = await kv('readonly', s => s.get('board')).catch(e => console.warn('load:', e))
if (saved) state = saved
else for (const [text, date] of [['Run a 10k', '2027-05-16'], ['Read 24 books', ''], ['Learn to surf', '2027-08-01']]) state.goals.push(newGoal({ text, date, seed: state.goals.length }))
const open = async blob => blob && toCanvas(await createImageBitmap(blob), 1600)
for (const g of state.goals) live.set(g.id, { photo: await open(g.photo), cut: await open(g.cut) })
const own = `${Math.round(screen.width * devicePixelRatio)}x${Math.round(screen.height * devicePixelRatio)}`
for (const v of [own, state.phone]) if ([...phone.options].some(o => o.value === v)) phone.value = v
document.querySelector(`[name=board][value=${state.board}]`).checked = true
setBoard(state.board)
setPhone()
state.goals.forEach(addRow)
for (const g of state.goals) if (g.kind === 'cutout') cut(g)

const at = e => { const b = view.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height] }
const under = e => hit(items(), ...at(e), view.clientHeight / view.clientWidth)
let drag

view.onpointerdown = e => {
  const [x, y] = at(e), g = find(under(e)?.id)
  select(g?.id)
  if (!g) return
  view.setPointerCapture(e.pointerId)
  drag = { g, dx: g.x - x, dy: g.y - y }
}
view.onpointermove = e => {
  if (!drag) return
  const [x, y] = at(e)
  drag.g.x = clamp(x + drag.dx, 0, 1)
  drag.g.y = clamp(y + drag.dy, 0, 1)
  render()
}
view.onpointerup = view.onpointercancel = () => { if (drag) { drag = undefined; save() } }
view.addEventListener('touchstart', e => { if (under(e.touches[0])) e.preventDefault() }, { passive: false })

const ACTIONS = {
  smaller: g => { g.s = clamp(g.s / 1.12, 0.35, 2.6) },
  bigger: g => { g.s = clamp(g.s * 1.12, 0.35, 2.6) },
  left: g => { g.r -= Math.PI / 36 },
  right: g => { g.r += Math.PI / 36 },
  ArrowLeft: g => { g.x = clamp(g.x - 0.01, 0, 1) },
  ArrowRight: g => { g.x = clamp(g.x + 0.01, 0, 1) },
  ArrowUp: g => { g.y = clamp(g.y - 0.005, 0, 1) },
  ArrowDown: g => { g.y = clamp(g.y + 0.005, 0, 1) },
}
const KEYS = { '-': 'smaller', '+': 'bigger', '=': 'bigger', '[': 'left', ']': 'right' }
function act(name) {
  const g = find(selected)
  if (!g || !ACTIONS[name]) return false
  ACTIONS[name](g)
  change()
  return true
}
$('tools').onclick = e => act(e.target.dataset.do)
view.onkeydown = e => { if (!e.ctrlKey && !e.metaKey && act(KEYS[e.key] ?? e.key)) e.preventDefault() }

let file
function saveFile() {
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    navigator.share({ files: [file] }).catch(e => { if (e.name !== 'AbortError') toast('Press and hold the picture to save it.') })
    return
  }
  Object.assign(document.createElement('a'), { href: $('result').src, download: file.name }).click()
}

$('download').onclick = async () => {
  if (!state.goals.length) return toast('Your board is empty. Add a photo or write a note first.')
  const blank = state.goals.find(g => g.kind === 'note' && !g.text.trim())
  if (blank) { toast('One note is still empty. Write on it or remove it.'); return $(blank.id).querySelector('input').focus() }
  if (cutting.size) return toast('Still cutting out a photo. Try again in a moment.')
  $('download').disabled = true
  try {
    const [W, H] = size(), c = Object.assign(document.createElement('canvas'), { width: W, height: H })
    compose(c.getContext('2d'), W, H, tex, state.board, items())
    file = new File([await toBlob(c, 'image/png')], `${document.title.toLowerCase().replaceAll(' ', '-')}-${W}x${H}.png`, { type: 'image/png' })
    URL.revokeObjectURL($('result').src)
    $('result').src = URL.createObjectURL(file)
    $('done').showModal()
  } catch (e) {
    console.warn('download:', e)
    toast('Couldn’t make the wallpaper. Close other tabs and try again.')
  }
  $('download').disabled = false
}
$('save').onclick = saveFile

$('files').onchange = async e => { const files = [...e.target.files]; e.target.value = ''; await addPhotos(files) }
$('write').onclick = () => { if (room()) { const g = newGoal(); addGoal(g); $(g.id).querySelector('input').focus() } }
$('boards').onchange = e => { setBoard(e.target.value); change() }
phone.onchange = () => { state.phone = phone.value; setPhone(); change() }
$('clock').onchange = e => { $('lock').hidden = !e.target.checked }
new ResizeObserver(render).observe(view)

const now = new Date()
$('day').textContent = now.toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })
$('time').textContent = now.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' }).replace(/ .*/, '')
for (const r of document.querySelectorAll('[name=board]')) r.nextElementSibling.getContext('2d').drawImage(texture(r.value, 288, 288), 0, 0, 144, 144)
render()
